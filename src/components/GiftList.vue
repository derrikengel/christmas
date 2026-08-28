<script setup lang="ts">
import { ref, nextTick } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import GiftForm from './GiftForm.vue'
import type { Gift, GiftRecipientInput, GiftUpdate } from '../composables/useGifts'
import type { Recipient } from '../composables/useRecipients'

const props = withDefaults(
  defineProps<{
    gifts?: Gift[]
    returnedGifts?: Gift[]
    loading?: boolean
    error?: string | null
    updateLoading?: boolean
    updateError?: string | null
    deleteLoading?: boolean
    updateGift: (id: string, fields: GiftUpdate, giftRecipients: GiftRecipientInput[]) => Promise<Gift | null>
    deleteGift: (id: string) => Promise<void>
    recipients?: Recipient[]
    currentRecipientId?: string | null
  }>(),
  {
    gifts: () => [],
    returnedGifts: () => [],
    loading: false,
    error: null,
    updateLoading: false,
    updateError: null,
    deleteLoading: false,
    recipients: () => [],
    currentRecipientId: null,
  },
)

const editingId = ref<string | null>(null)
const editFormRef = ref<InstanceType<typeof GiftForm> | null>(null)
const editButtonRefs = ref<Record<string, HTMLElement>>({})
const listRef = ref<HTMLElement | null>(null)

function setEditButtonRef(id: string, el: Element | null) {
  if (el) {
    editButtonRefs.value[id] = el as HTMLElement
  } else {
    delete editButtonRefs.value[id]
  }
}

function setEditFormRef(el: Element | ComponentPublicInstance | null) {
  editFormRef.value = el as InstanceType<typeof GiftForm> | null
}

async function startEdit(id: string) {
  editingId.value = id
  await nextTick()
  editFormRef.value?.focus()
}

async function stopEdit(id: string) {
  editingId.value = null
  await nextTick()
  editButtonRefs.value[id]?.focus()
}

async function handleDelete(id: string, name: string) {
  const confirmed = window.confirm(`Delete "${name}"?`)
  if (!confirmed) {
    return
  }

  await props.deleteGift(id)
  await nextTick()
  listRef.value?.focus()
}

function formatCost(cost: number | null | undefined) {
  return cost === null || cost === undefined ? '' : `$${Number(cost).toFixed(2)}`
}

function otherRecipientNames(gift: Gift) {
  return (gift.recipients ?? [])
    .filter((recipient) => recipient.id !== props.currentRecipientId && recipient.name)
    .map((recipient) => recipient.name)
    .join(', ')
}
</script>

<template>
  <div ref="listRef" tabindex="-1" class="space-y-4 focus:outline-none">
    <span role="status" class="sr-only">{{ loading ? 'Loading gifts…' : '' }}</span>
    <p v-if="loading && gifts.length === 0" class="text-sm text-neutral-500">Loading gifts…</p>
    <p v-if="error" role="alert" class="text-red-600 text-sm">{{ error }}</p>
    <p v-if="!loading && gifts.length === 0 && !error" class="text-sm text-neutral-500">
      No gifts yet. Add one below.
    </p>

    <ul v-if="gifts.length > 0" class="divide-y divide-neutral-200">
      <li v-for="gift in gifts" :key="gift.id" class="py-3 space-y-2">
        <template v-if="editingId === gift.id">
          <GiftForm
            :ref="setEditFormRef"
            :gift="gift"
            :add-gift="null"
            :update-gift="updateGift"
            :loading="updateLoading"
            :error="updateError"
            :recipients="recipients"
            :current-recipient-id="currentRecipientId"
            @done="stopEdit(gift.id)"
          />
        </template>
        <template v-else>
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="font-medium">
                {{ gift.name }}
                <span
                  v-if="gift.recipients && gift.recipients.length > 1 && otherRecipientNames(gift)"
                  class="ml-1 inline-block text-xs font-normal text-blue-700 bg-blue-50 rounded px-1.5 py-0.5 align-middle"
                >
                  Also for {{ otherRecipientNames(gift) }}
                </span>
              </p>
              <p class="text-sm text-neutral-600">
                <span v-if="gift.cost !== null && gift.cost !== undefined">{{ formatCost(gift.cost) }} · </span>
                <span v-if="gift.store">{{ gift.store }} · </span>
                {{ gift.status }}
              </p>
            </div>
            <div class="flex gap-2 shrink-0">
              <button
                :ref="(el) => setEditButtonRef(gift.id, el as Element | null)"
                type="button"
                class="text-sm border border-neutral-300 rounded px-2 py-1"
                @click="startEdit(gift.id)"
              >
                Edit
              </button>
              <button
                type="button"
                :disabled="deleteLoading"
                class="text-sm border border-neutral-300 rounded px-2 py-1 disabled:opacity-50"
                @click="handleDelete(gift.id, gift.name)"
              >
                {{ deleteLoading ? 'Deleting…' : 'Delete' }}
              </button>
            </div>
          </div>
        </template>
      </li>
    </ul>

    <section v-if="returnedGifts.length > 0" class="space-y-2">
      <h3 class="text-sm font-medium text-neutral-700">Returns</h3>
      <ul class="divide-y divide-neutral-200">
        <li v-for="gift in returnedGifts" :key="gift.id" class="py-2">
          <p class="font-medium">{{ gift.name }}</p>
          <p class="text-sm text-neutral-600">
            <span v-if="gift.cost !== null && gift.cost !== undefined">{{ formatCost(gift.cost) }} · </span>
            <span v-if="gift.store">{{ gift.store }}</span>
          </p>
        </li>
      </ul>
    </section>
  </div>
</template>
