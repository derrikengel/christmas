<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import GiftForm from './GiftForm.vue'
import ResponsiveDialog from './ResponsiveDialog.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import { useDiscardableDialog } from '../composables/useDiscardableDialog'
import type { Gift, GiftRecipientInput, GiftUpdate } from '../composables/useGifts'
import type { Recipient } from '../composables/useRecipients'
import { GIFT_STATUS_BADGE_CLASS } from '../lib/giftStatus'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'

const props = withDefaults(
  defineProps<{
    gifts?: Gift[]
    returnedGifts?: Gift[]
    loading?: boolean
    error?: string | null
    updateLoading?: boolean
    updateError?: string | null
    // The id of the gift currently being deleted (null when no delete is in flight) — scoped by
    // id rather than a blanket boolean so deleting one row doesn't disable/relabel every other
    // row's delete button across both the active list and the Returns section below it.
    deletingId?: string | null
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
    deletingId: null,
    recipients: () => [],
    currentRecipientId: null,
  },
)

const editingGift = ref<Gift | null>(null)
const giftFormRef = ref<InstanceType<typeof GiftForm> | null>(null)
const listRef = ref<HTMLElement | null>(null)
const deletingGift = ref<Gift | null>(null)
const deleteConfirmOpen = ref(false)

function startEdit(gift: Gift) {
  editingGift.value = gift
}

function stopEdit() {
  editingGift.value = null
}

// `open` here is derived from `editingGift` rather than a plain boolean, so closing means clearing
// it (stopEdit) rather than flipping a stored flag — see useDiscardableDialog's `source` param.
const editDialogSource = computed<boolean>({
  get: () => editingGift.value !== null,
  set: (value) => {
    if (!value) {
      stopEdit()
    }
  },
})

const {
  open: editDialogOpen,
  discardConfirmOpen,
  confirmDiscard: confirmDiscardEdit,
} = useDiscardableDialog(editDialogSource, () => giftFormRef.value?.isDirty() ?? false)

function startDelete(gift: Gift) {
  deletingGift.value = gift
  deleteConfirmOpen.value = true
}

const deleteConfirmDescription = computed(
  () => `Delete "${deletingGift.value?.name}"? This can't be undone.`,
)

async function confirmDelete() {
  const gift = deletingGift.value
  deleteConfirmOpen.value = false
  deletingGift.value = null
  if (!gift) {
    return
  }

  await props.deleteGift(gift.id)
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
  <div ref="listRef" tabindex="-1" class="flex flex-col gap-4 focus:outline-none">
    <span role="status" class="sr-only">
      {{ loading ? 'Loading gifts…' : deletingId ? 'Deleting gift…' : '' }}
    </span>

    <div v-if="loading && gifts.length === 0" class="flex flex-col gap-3">
      <Skeleton class="h-16 w-full" />
      <Skeleton class="h-16 w-full" />
    </div>

    <Alert v-if="error" variant="destructive">
      <AlertDescription>{{ error }}</AlertDescription>
    </Alert>

    <p v-if="!loading && gifts.length === 0 && !error" class="text-sm text-muted-foreground">
      No gifts yet. Use the Add button to track one.
    </p>

    <ul v-if="gifts.length > 0" class="flex flex-col">
      <template v-for="(gift, index) in gifts" :key="gift.id">
        <Separator v-if="index > 0" />
        <li class="py-3">
          <div class="flex items-start justify-between gap-2">
            <div class="flex flex-col gap-1">
              <p class="font-medium">
                {{ gift.name }}
                <Badge
                  v-if="gift.recipients && gift.recipients.length > 1 && otherRecipientNames(gift)"
                  variant="secondary"
                  class="ml-1 align-middle"
                >
                  Also for {{ otherRecipientNames(gift) }}
                </Badge>
              </p>
              <p class="text-sm text-muted-foreground">
                <span v-if="gift.cost !== null && gift.cost !== undefined">{{ formatCost(gift.cost) }} · </span>
                <span v-if="gift.store">{{ gift.store }} · </span>
                <Badge :class="GIFT_STATUS_BADGE_CLASS[gift.status]">{{ gift.status }}</Badge>
              </p>
            </div>
            <div class="flex gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                :aria-label="`Edit ${gift.name}`"
                @click="startEdit(gift)"
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                :disabled="deletingId === gift.id"
                :aria-label="deletingId === gift.id ? `Deleting ${gift.name}` : `Delete ${gift.name}`"
                @click="startDelete(gift)"
              >
                {{ deletingId === gift.id ? 'Deleting…' : 'Delete' }}
              </Button>
            </div>
          </div>
        </li>
      </template>
    </ul>

    <section v-if="returnedGifts.length > 0" class="flex flex-col gap-2">
      <h3 class="text-sm font-medium text-muted-foreground">Returns</h3>
      <ul class="flex flex-col">
        <template v-for="(gift, index) in returnedGifts" :key="gift.id">
          <Separator v-if="index > 0" />
          <li class="py-2">
            <div class="flex items-start justify-between gap-2">
              <div class="flex flex-col gap-1">
                <p class="font-medium">{{ gift.name }}</p>
                <p class="text-sm text-muted-foreground">
                  <span v-if="gift.cost !== null && gift.cost !== undefined">{{ formatCost(gift.cost) }} · </span>
                  <span v-if="gift.store">{{ gift.store }}</span>
                </p>
              </div>
              <div class="flex gap-2 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  :aria-label="`Edit ${gift.name}`"
                  @click="startEdit(gift)"
                >
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  :disabled="deletingId === gift.id"
                  :aria-label="deletingId === gift.id ? `Deleting ${gift.name}` : `Delete ${gift.name}`"
                  @click="startDelete(gift)"
                >
                  {{ deletingId === gift.id ? 'Deleting…' : 'Delete' }}
                </Button>
              </div>
            </div>
          </li>
        </template>
      </ul>
    </section>

    <ResponsiveDialog
      v-model:open="editDialogOpen"
      :title="editingGift ? `Edit ${editingGift.name}` : 'Edit gift'"
      description="Update details for this gift."
    >
      <GiftForm
        v-if="editingGift"
        ref="giftFormRef"
        :gift="editingGift"
        :add-gift="null"
        :update-gift="updateGift"
        :loading="updateLoading"
        :error="updateError"
        :recipients="recipients"
        :current-recipient-id="currentRecipientId"
        @done="stopEdit"
      />
    </ResponsiveDialog>

    <ConfirmDialog
      v-model:open="discardConfirmOpen"
      title="Discard unsaved changes?"
      description="You have unsaved changes to this gift. Closing now will discard them."
      cancel-label="Keep editing"
      confirm-label="Discard changes"
      @confirm="confirmDiscardEdit"
    />

    <ConfirmDialog
      v-model:open="deleteConfirmOpen"
      title="Delete gift?"
      :description="deleteConfirmDescription"
      cancel-label="Cancel"
      confirm-label="Delete"
      @confirm="confirmDelete"
    />
  </div>
</template>
