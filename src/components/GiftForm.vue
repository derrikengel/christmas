<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { evenSplit, allocationsWithinTolerance } from '../lib/giftAllocations'
import type { Gift, GiftInsert, GiftUpdate, GiftRecipientInput } from '../composables/useGifts'
import type { GiftStatus } from '../lib/database.types'
import type { Recipient } from '../composables/useRecipients'

const props = withDefaults(
  defineProps<{
    gift?: Gift | null
    addGift?: ((fields: GiftInsert, giftRecipients: GiftRecipientInput[]) => Promise<Gift | null>) | null
    updateGift?: ((id: string, fields: GiftUpdate, giftRecipients: GiftRecipientInput[]) => Promise<Gift | null>) | null
    loading?: boolean
    error?: string | null
    recipients?: Recipient[]
    currentRecipientId?: string | null
  }>(),
  {
    gift: null,
    addGift: null,
    updateGift: null,
    loading: false,
    error: null,
    recipients: () => [],
    currentRecipientId: null,
  },
)

const emit = defineEmits<{
  done: []
}>()

const statuses: GiftStatus[] = [
  'Purchased',
  'Shipped',
  'Ready for pickup',
  'Received',
  'Wrapped',
  'Return',
]

interface FormFields {
  name: string
  cost: string
  store: string
  product_link: string
  status: GiftStatus
}

function blankFields(): FormFields {
  return {
    name: '',
    cost: '',
    store: '',
    product_link: '',
    status: 'Purchased',
  }
}

const fields = ref<FormFields>(blankFields())
// These two persist regardless of which status branch is currently rendered —
// switching status away from Shipped/Received must not lose previously entered values.
const shipmentTrackingLink = ref('')
const storageLocation = ref('')
const nameInput = ref<HTMLInputElement | null>(null)
// Client-side validation error (e.g. a non-numeric cost) — distinct from the `error` prop,
// which comes from the server/composable. Shown together, but never conflated with a
// specific field via aria-invalid/aria-describedby, since neither is attributable to one field.
const validationError = ref<string | null>(null)
// Blocks the last recipient checkbox from being unchecked — a gift always needs at least one.
const recipientSelectionError = ref<string | null>(null)

const selectedRecipientIds = ref<string[]>([])
// Map of recipientId -> string, mirroring the string-based binding used for `fields.cost`.
const allocations = ref<Record<string, string>>({})

function formatAllocation(value: number | null | undefined) {
  return value === null || value === undefined ? '' : String(value)
}

function recipientName(id: string) {
  return props.recipients.find((recipient) => recipient.id === id)?.name ?? ''
}

// Suppresses the even-split reset (below) while loadFromGift is populating state from a gift
// prop change — an existing gift's saved (possibly uneven) allocations should load as-is, not
// get immediately overwritten by a fresh even split.
let suppressAllocationReset = false

async function loadFromGift(gift: Gift | null | undefined) {
  suppressAllocationReset = true

  if (!gift) {
    fields.value = blankFields()
    shipmentTrackingLink.value = ''
    storageLocation.value = ''
    selectedRecipientIds.value = props.currentRecipientId ? [props.currentRecipientId] : []
    allocations.value = {}
  } else {
    fields.value = {
      name: gift.name ?? '',
      cost: gift.cost === null || gift.cost === undefined ? '' : String(gift.cost),
      store: gift.store ?? '',
      product_link: gift.product_link ?? '',
      status: gift.status ?? 'Purchased',
    }
    shipmentTrackingLink.value = gift.shipment_tracking_link ?? ''
    storageLocation.value = gift.storage_location ?? ''
    selectedRecipientIds.value = (gift.recipients ?? []).map((r) => r.id)
    allocations.value = Object.fromEntries(
      (gift.recipients ?? []).map((r) => [r.id, formatAllocation(r.allocation)]),
    )
  }

  await nextTick()
  suppressAllocationReset = false
}

watch(
  () => props.gift,
  (gift) => loadFromGift(gift),
  { immediate: true },
)

function recomputeAllocations() {
  const ids = selectedRecipientIds.value
  const rawCost = fields.value.cost
  const parsedCost = rawCost === '' ? null : Number(rawCost)
  const costForSplit = parsedCost === null || Number.isNaN(parsedCost) ? null : parsedCost
  const shares = evenSplit(costForSplit, ids.length || 1)
  allocations.value = Object.fromEntries(ids.map((id, i) => [id, formatAllocation(shares[i])]))
}

watch(
  [selectedRecipientIds, () => fields.value.cost],
  () => {
    if (suppressAllocationReset) {
      return
    }
    recomputeAllocations()
  },
)

function handleToggleRecipient(id: string, checked: boolean, event?: Event) {
  if (!checked) {
    if (selectedRecipientIds.value.length <= 1) {
      recipientSelectionError.value = 'A gift must have at least one recipient.'
      if (event) {
        ;(event.target as HTMLInputElement).checked = true
      }
      return
    }
    selectedRecipientIds.value = selectedRecipientIds.value.filter((rid) => rid !== id)
  } else {
    selectedRecipientIds.value = [...selectedRecipientIds.value, id]
  }
  recipientSelectionError.value = null
}

async function handleSubmit() {
  validationError.value = null

  const rawCost = fields.value.cost
  const parsedCost = rawCost === '' ? null : Number(rawCost)
  if (parsedCost !== null && Number.isNaN(parsedCost)) {
    validationError.value = 'Cost must be a number'
    return
  }

  if (selectedRecipientIds.value.length === 0) {
    validationError.value = 'A gift must have at least one recipient.'
    return
  }

  const giftRecipients: GiftRecipientInput[] = selectedRecipientIds.value.map((id) => ({
    recipientId: id,
    allocation:
      rawCost === '' ? null : allocations.value[id] === '' ? NaN : Number(allocations.value[id]),
  }))

  if (
    rawCost !== '' &&
    !allocationsWithinTolerance(
      giftRecipients.map((r) => r.allocation),
      parsedCost,
    )
  ) {
    validationError.value = "Recipient allocations must add up to the gift's cost"
    return
  }

  const payload: GiftInsert = {
    name: fields.value.name.trim(),
    cost: parsedCost,
    store: fields.value.store.trim() || null,
    product_link: fields.value.product_link.trim() || null,
    status: fields.value.status,
    shipment_tracking_link: shipmentTrackingLink.value.trim() || null,
    storage_location: storageLocation.value.trim() || null,
  }

  if (props.gift) {
    const updated = await props.updateGift?.(props.gift.id, payload, giftRecipients)
    if (updated) {
      emit('done')
    }
    return
  }

  const created = await props.addGift?.(payload, giftRecipients)
  if (created) {
    fields.value = blankFields()
    shipmentTrackingLink.value = ''
    storageLocation.value = ''
    selectedRecipientIds.value = props.currentRecipientId ? [props.currentRecipientId] : []
    allocations.value = {}
    nameInput.value?.focus()
  }
}

function handleCancel() {
  emit('done')
}

defineExpose({
  focus: () => nameInput.value?.focus(),
})
</script>

<template>
  <form class="space-y-3" @submit.prevent="handleSubmit">
    <div class="space-y-1">
      <label :for="`gift-name-${gift?.id ?? 'new'}`" class="block text-sm font-medium">
        Gift name
      </label>
      <input
        :id="`gift-name-${gift?.id ?? 'new'}`"
        ref="nameInput"
        v-model="fields.name"
        type="text"
        required
        class="w-full border border-neutral-300 rounded px-3 py-2"
      />
    </div>

    <div class="space-y-1">
      <label :for="`gift-cost-${gift?.id ?? 'new'}`" class="block text-sm font-medium">
        Cost
      </label>
      <input
        :id="`gift-cost-${gift?.id ?? 'new'}`"
        v-model="fields.cost"
        type="number"
        min="0"
        step="0.01"
        class="w-full border border-neutral-300 rounded px-3 py-2"
      />
    </div>

    <fieldset
      v-if="recipients.length > 0"
      class="space-y-1"
      :aria-describedby="recipientSelectionError ? `gift-recipients-error-${gift?.id ?? 'new'}` : undefined"
    >
      <legend class="block text-sm font-medium">Recipients</legend>
      <div class="space-y-1">
        <label
          v-for="recipient in recipients"
          :key="recipient.id"
          class="flex items-center gap-2 text-sm"
        >
          <input
            type="checkbox"
            :checked="selectedRecipientIds.includes(recipient.id)"
            class="rounded border-neutral-300 focus:ring-2 focus:ring-neutral-900 focus:outline-none"
            @change="handleToggleRecipient(recipient.id, ($event.target as HTMLInputElement).checked, $event)"
          />
          {{ recipient.name }}
        </label>
      </div>
      <p
        v-if="recipientSelectionError"
        :id="`gift-recipients-error-${gift?.id ?? 'new'}`"
        role="alert"
        class="text-red-600 text-sm"
      >
        {{ recipientSelectionError }}
      </p>
    </fieldset>

    <div aria-live="polite">
      <div
        v-if="selectedRecipientIds.length > 1 && fields.cost !== ''"
        class="space-y-2 rounded border border-neutral-200 p-3"
      >
        <p class="text-sm font-medium">Split cost between recipients</p>
        <div
          v-for="id in selectedRecipientIds"
          :key="id"
          class="flex items-center gap-2"
        >
          <label
            :for="`gift-allocation-${gift?.id ?? 'new'}-${id}`"
            class="flex-1 text-sm text-neutral-700"
          >
            {{ recipientName(id) }}
          </label>
          <input
            :id="`gift-allocation-${gift?.id ?? 'new'}-${id}`"
            v-model="allocations[id]"
            type="number"
            min="0"
            step="0.01"
            class="w-28 border border-neutral-300 rounded px-2 py-1"
          />
        </div>
      </div>
    </div>

    <div class="space-y-1">
      <label :for="`gift-store-${gift?.id ?? 'new'}`" class="block text-sm font-medium">
        Store
      </label>
      <input
        :id="`gift-store-${gift?.id ?? 'new'}`"
        v-model="fields.store"
        type="text"
        class="w-full border border-neutral-300 rounded px-3 py-2"
      />
    </div>

    <div class="space-y-1">
      <label :for="`gift-product-link-${gift?.id ?? 'new'}`" class="block text-sm font-medium">
        Product link
      </label>
      <input
        :id="`gift-product-link-${gift?.id ?? 'new'}`"
        v-model="fields.product_link"
        type="url"
        class="w-full border border-neutral-300 rounded px-3 py-2"
      />
    </div>

    <div class="space-y-1">
      <label :for="`gift-status-${gift?.id ?? 'new'}`" class="block text-sm font-medium">
        Status
      </label>
      <select
        :id="`gift-status-${gift?.id ?? 'new'}`"
        v-model="fields.status"
        class="w-full border border-neutral-300 rounded px-3 py-2"
      >
        <option v-for="status in statuses" :key="status" :value="status">{{ status }}</option>
      </select>
    </div>

    <div aria-live="polite">
      <div v-if="fields.status === 'Shipped'" class="space-y-1">
        <label :for="`gift-tracking-link-${gift?.id ?? 'new'}`" class="block text-sm font-medium">
          Shipment tracking link
        </label>
        <input
          :id="`gift-tracking-link-${gift?.id ?? 'new'}`"
          v-model="shipmentTrackingLink"
          type="url"
          class="w-full border border-neutral-300 rounded px-3 py-2"
        />
      </div>

      <div v-if="fields.status === 'Received'" class="space-y-1">
        <label :for="`gift-storage-location-${gift?.id ?? 'new'}`" class="block text-sm font-medium">
          Storage location
        </label>
        <input
          :id="`gift-storage-location-${gift?.id ?? 'new'}`"
          v-model="storageLocation"
          type="text"
          class="w-full border border-neutral-300 rounded px-3 py-2"
        />
      </div>
    </div>

    <div class="flex gap-2">
      <button
        type="submit"
        :disabled="loading"
        class="flex-1 bg-neutral-900 text-white rounded px-3 py-2 disabled:opacity-50"
      >
        {{ loading ? 'Saving…' : gift ? 'Save changes' : 'Add gift' }}
      </button>
      <button
        v-if="gift"
        type="button"
        class="border border-neutral-300 rounded px-3 py-2"
        @click="handleCancel"
      >
        Cancel
      </button>
    </div>
    <span role="status" class="sr-only">{{ loading ? 'Saving…' : '' }}</span>

    <p v-if="validationError || error" role="alert" class="text-red-600 text-sm">
      {{ validationError || error }}
    </p>
  </form>
</template>
