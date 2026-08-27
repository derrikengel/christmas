<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  gift: {
    type: Object,
    default: null,
  },
  addGift: {
    type: Function,
    default: null,
  },
  updateGift: {
    type: Function,
    default: null,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  error: {
    type: String,
    default: null,
  },
})

const emit = defineEmits(['done'])

const statuses = [
  'Purchased',
  'Shipped',
  'Ready for pickup',
  'Received',
  'Wrapped',
  'Return',
]

function blankFields() {
  return {
    name: '',
    cost: '',
    store: '',
    product_link: '',
    status: 'Purchased',
  }
}

const fields = ref(blankFields())
// These two persist regardless of which status branch is currently rendered —
// switching status away from Shipped/Received must not lose previously entered values.
const shipmentTrackingLink = ref('')
const storageLocation = ref('')
const nameInput = ref(null)
// Client-side validation error (e.g. a non-numeric cost) — distinct from the `error` prop,
// which comes from the server/composable. Shown together, but never conflated with a
// specific field via aria-invalid/aria-describedby, since neither is attributable to one field.
const validationError = ref(null)

function loadFromGift(gift) {
  if (!gift) {
    fields.value = blankFields()
    shipmentTrackingLink.value = ''
    storageLocation.value = ''
    return
  }

  fields.value = {
    name: gift.name ?? '',
    cost: gift.cost ?? '',
    store: gift.store ?? '',
    product_link: gift.product_link ?? '',
    status: gift.status ?? 'Purchased',
  }
  shipmentTrackingLink.value = gift.shipment_tracking_link ?? ''
  storageLocation.value = gift.storage_location ?? ''
}

watch(
  () => props.gift,
  (gift) => loadFromGift(gift),
  { immediate: true },
)

async function handleSubmit() {
  validationError.value = null

  const rawCost = fields.value.cost
  const parsedCost = rawCost === '' ? null : Number(rawCost)
  if (parsedCost !== null && Number.isNaN(parsedCost)) {
    validationError.value = 'Cost must be a number'
    return
  }

  const payload = {
    name: fields.value.name.trim(),
    cost: parsedCost,
    store: fields.value.store.trim() || null,
    product_link: fields.value.product_link.trim() || null,
    status: fields.value.status,
    shipment_tracking_link: shipmentTrackingLink.value.trim() || null,
    storage_location: storageLocation.value.trim() || null,
  }

  if (props.gift) {
    const updated = await props.updateGift(props.gift.id, payload)
    if (updated) {
      emit('done')
    }
    return
  }

  const created = await props.addGift(payload)
  if (created) {
    fields.value = blankFields()
    shipmentTrackingLink.value = ''
    storageLocation.value = ''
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
