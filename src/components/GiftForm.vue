<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { evenSplit, allocationsWithinTolerance } from '../lib/giftAllocations'
import { GIFT_STATUS_DOT_CLASS } from '../lib/giftStatus'
import type { Gift, GiftInsert, GiftUpdate, GiftRecipientInput } from '../composables/useGifts'
import type { GiftStatus } from '../lib/database.types'
import type { Recipient } from '../composables/useRecipients'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Combobox,
  ComboboxAnchor,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxTrigger,
  ComboboxViewport,
} from '@/components/ui/combobox'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CheckIcon, ChevronsUpDownIcon } from '@lucide/vue'
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldSet,
  FieldLegend,
} from '@/components/ui/field'

const props = withDefaults(
  defineProps<{
    gift?: Gift | null
    addGift?: ((fields: GiftInsert, giftRecipients: GiftRecipientInput[]) => Promise<Gift | null>) | null
    updateGift?: ((id: string, fields: GiftUpdate, giftRecipients: GiftRecipientInput[]) => Promise<Gift | null>) | null
    loading?: boolean
    error?: string | null
    recipients?: Recipient[]
    currentRecipientId?: string | null
    // Distinguishes this form's element ids from another GiftForm instance mounted at the same
    // time (e.g. a recipient's own inline "add gift" form vs. the dashboard's global one).
    idScope?: string
  }>(),
  {
    gift: null,
    addGift: null,
    updateGift: null,
    loading: false,
    error: null,
    recipients: () => [],
    currentRecipientId: null,
    idScope: 'new',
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
const nameInput = ref<InstanceType<typeof Input> | null>(null)
// Client-side validation error (e.g. a non-numeric cost) — distinct from the `error` prop,
// which comes from the server/composable. Shown together, but never conflated with a
// specific field via aria-invalid/aria-describedby, since neither is attributable to one field.
const validationError = ref<string | null>(null)
// Blocks the last recipient checkbox from being unchecked — a gift always needs at least one.
const recipientSelectionError = ref<string | null>(null)

const selectedRecipientIds = ref<string[]>([])
// Map of recipientId -> string, mirroring the string-based binding used for `fields.cost`.
const allocations = ref<Record<string, string>>({})
// Snapshot of form state right after it's loaded from a gift (or blanked) — compared against the
// live state to answer "does closing this form right now lose anything?", e.g. for an unsaved-
// changes confirmation before a containing dialog closes.
const initialSnapshot = ref('')

function snapshotState() {
  return JSON.stringify({
    fields: fields.value,
    shipmentTrackingLink: shipmentTrackingLink.value,
    storageLocation: storageLocation.value,
    selectedRecipientIds: [...selectedRecipientIds.value].sort(),
    allocations: allocations.value,
  })
}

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
  initialSnapshot.value = snapshotState()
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

const selectedRecipients = computed<Recipient[]>({
  get: () => props.recipients.filter((recipient) => selectedRecipientIds.value.includes(recipient.id)),
  set: (recipients) => {
    if (recipients.length === 0) {
      recipientSelectionError.value = 'A gift must have at least one recipient.'
      return
    }
    selectedRecipientIds.value = recipients.map((recipient) => recipient.id)
    recipientSelectionError.value = null
  },
})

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
    initialSnapshot.value = snapshotState()
    nameInput.value?.focus()
  }
}

function handleCancel() {
  emit('done')
}

const isDirty = computed(() => snapshotState() !== initialSnapshot.value)

defineExpose({
  focus: () => nameInput.value?.focus(),
  isDirty: () => isDirty.value,
})
</script>

<template>
  <form @submit.prevent="handleSubmit">
    <FieldGroup>
      <Field>
        <FieldLabel :for="`gift-name-${gift?.id ?? idScope}`">Gift name</FieldLabel>
        <Input :id="`gift-name-${gift?.id ?? idScope}`" ref="nameInput" v-model="fields.name" type="text" required />
      </Field>

      <Field>
        <FieldLabel :for="`gift-cost-${gift?.id ?? idScope}`">Cost</FieldLabel>
        <Input
          :id="`gift-cost-${gift?.id ?? idScope}`"
          v-model="fields.cost"
          type="number"
          min="0"
          step="0.01"
        />
      </Field>

      <FieldSet
        v-if="recipients.length > 0"
        :aria-describedby="recipientSelectionError ? `gift-recipients-error-${gift?.id ?? idScope}` : undefined"
      >
        <FieldLegend variant="label">Recipients</FieldLegend>
        <Combobox v-model="selectedRecipients" multiple by="id">
          <ComboboxAnchor as-child>
            <ComboboxTrigger as-child>
              <Button type="button" variant="outline" class="w-full justify-between font-normal">
                <span class="truncate">
                  {{
                    selectedRecipients.length > 0
                      ? selectedRecipients.map((recipient) => recipient.name).join(', ')
                      : 'Select recipients…'
                  }}
                </span>
                <ChevronsUpDownIcon class="opacity-50" />
              </Button>
            </ComboboxTrigger>
          </ComboboxAnchor>
          <ComboboxList>
            <ComboboxInput placeholder="Search recipients…" />
            <ComboboxViewport>
              <ComboboxEmpty>No recipients found.</ComboboxEmpty>
              <ComboboxGroup>
                <ComboboxItem
                  v-for="recipient in recipients"
                  :key="recipient.id"
                  :value="recipient"
                >
                  {{ recipient.name }}
                  <ComboboxItemIndicator>
                    <CheckIcon class="size-3.5" />
                  </ComboboxItemIndicator>
                </ComboboxItem>
              </ComboboxGroup>
            </ComboboxViewport>
          </ComboboxList>
        </Combobox>
        <FieldError v-if="recipientSelectionError" :id="`gift-recipients-error-${gift?.id ?? idScope}`">
          {{ recipientSelectionError }}
        </FieldError>
      </FieldSet>

      <div aria-live="polite">
        <FieldSet v-if="selectedRecipientIds.length > 1 && fields.cost !== ''">
          <FieldLegend variant="label">Split cost between recipients</FieldLegend>
          <FieldGroup>
            <Field
              v-for="id in selectedRecipientIds"
              :key="id"
              orientation="horizontal"
            >
              <FieldLabel :for="`gift-allocation-${gift?.id ?? idScope}-${id}`" class="flex-1 font-normal">
                {{ recipientName(id) }}
              </FieldLabel>
              <Input
                :id="`gift-allocation-${gift?.id ?? idScope}-${id}`"
                v-model="allocations[id]"
                type="number"
                min="0"
                step="0.01"
                class="w-28"
              />
            </Field>
          </FieldGroup>
        </FieldSet>
      </div>

      <Field>
        <FieldLabel :for="`gift-store-${gift?.id ?? idScope}`">Store</FieldLabel>
        <Input :id="`gift-store-${gift?.id ?? idScope}`" v-model="fields.store" type="text" />
      </Field>

      <Field>
        <FieldLabel :for="`gift-product-link-${gift?.id ?? idScope}`">Product link</FieldLabel>
        <Input :id="`gift-product-link-${gift?.id ?? idScope}`" v-model="fields.product_link" type="url" />
      </Field>

      <Field>
        <FieldLabel :for="`gift-status-${gift?.id ?? idScope}`">Status</FieldLabel>
        <Select v-model="fields.status">
          <SelectTrigger :id="`gift-status-${gift?.id ?? idScope}`" class="w-full">
            <SelectValue v-slot="{ modelValue }">
              <span class="inline-flex items-center gap-2">
                <span
                  class="size-2 rounded-full"
                  :class="GIFT_STATUS_DOT_CLASS[modelValue as GiftStatus]"
                  aria-hidden="true"
                />
                {{ modelValue }}
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem v-for="status in statuses" :key="status" :value="status">
                <span class="inline-flex items-center gap-2">
                  <span class="size-2 rounded-full" :class="GIFT_STATUS_DOT_CLASS[status]" aria-hidden="true" />
                  {{ status }}
                </span>
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <div aria-live="polite">
        <FieldGroup>
          <Field v-if="fields.status === 'Shipped'">
            <FieldLabel :for="`gift-tracking-link-${gift?.id ?? idScope}`">Shipment tracking link</FieldLabel>
            <Input :id="`gift-tracking-link-${gift?.id ?? idScope}`" v-model="shipmentTrackingLink" type="url" />
          </Field>

          <Field v-if="fields.status === 'Received'">
            <FieldLabel :for="`gift-storage-location-${gift?.id ?? idScope}`">Storage location</FieldLabel>
            <Input :id="`gift-storage-location-${gift?.id ?? idScope}`" v-model="storageLocation" type="text" />
          </Field>
        </FieldGroup>
      </div>

      <Field orientation="horizontal">
        <Button type="submit" :disabled="loading" class="flex-1">
          {{ loading ? 'Saving…' : gift ? 'Save changes' : 'Add gift' }}
        </Button>
        <Button v-if="gift" type="button" variant="outline" @click="handleCancel">
          Cancel
        </Button>
      </Field>
      <span role="status" class="sr-only">{{ loading ? 'Saving…' : '' }}</span>

      <FieldError v-if="validationError || error">{{ validationError || error }}</FieldError>
    </FieldGroup>
  </form>
</template>
