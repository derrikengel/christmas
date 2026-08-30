<script setup lang="ts">
import { ref, nextTick } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import GiftForm from './GiftForm.vue'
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
  <div ref="listRef" tabindex="-1" class="flex flex-col gap-4 focus:outline-none">
    <span role="status" class="sr-only">{{ loading ? 'Loading gifts…' : '' }}</span>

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
                  :ref="(el) => setEditButtonRef(gift.id, el as Element | null)"
                  type="button"
                  variant="outline"
                  size="sm"
                  @click="startEdit(gift.id)"
                >
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  :disabled="deleteLoading"
                  @click="handleDelete(gift.id, gift.name)"
                >
                  {{ deleteLoading ? 'Deleting…' : 'Delete' }}
                </Button>
              </div>
            </div>
          </template>
        </li>
      </template>
    </ul>

    <section v-if="returnedGifts.length > 0" class="flex flex-col gap-2">
      <h3 class="text-sm font-medium text-muted-foreground">Returns</h3>
      <ul class="flex flex-col">
        <template v-for="(gift, index) in returnedGifts" :key="gift.id">
          <Separator v-if="index > 0" />
          <li class="py-2">
            <p class="font-medium">{{ gift.name }}</p>
            <p class="text-sm text-muted-foreground">
              <span v-if="gift.cost !== null && gift.cost !== undefined">{{ formatCost(gift.cost) }} · </span>
              <span v-if="gift.store">{{ gift.store }}</span>
            </p>
          </li>
        </template>
      </ul>
    </section>
  </div>
</template>
