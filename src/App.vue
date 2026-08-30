<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { useAuth } from './composables/useAuth'
import { useRecipients } from './composables/useRecipients'
import { useGifts, type GiftInsert, type GiftRecipientInput } from './composables/useGifts'
import SignInForm from './components/SignInForm.vue'
import RecipientList from './components/RecipientList.vue'
import RecipientForm from './components/RecipientForm.vue'
import GiftForm from './components/GiftForm.vue'
import GiftsPanel from './components/GiftsPanel.vue'
import ResponsiveDialog from './components/ResponsiveDialog.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import { useDiscardableDialog } from './composables/useDiscardableDialog'
import { Button } from '@/components/ui/button'
import { GiftIcon, PlusIcon, UserIcon } from '@lucide/vue'

const { user, signOut } = useAuth()
const { recipients } = useRecipients()
// Only the insert path (addGift) is used here — the dashboard's global "Add gift" dialog isn't
// scoped to any one recipient's list, so the recipient-scoped reactive state this composable
// otherwise tracks (gifts, fetchGifts, etc.) is irrelevant and the id passed in is never used by addGift.
const { addGift, addLoading: addGiftLoading, addError: addGiftError } = useGifts('')

const headingRef = ref<HTMLElement | null>(null)
const recipientsHeadingRef = ref<HTMLElement | null>(null)
const giftsPanelRef = ref<InstanceType<typeof GiftsPanel> | null>(null)
const addGiftFormRef = ref<InstanceType<typeof GiftForm> | null>(null)
const selectedRecipientId = ref<string | null>(null)
const addMenuOpen = ref(false)
const addRecipientOpen = ref(false)
const addGiftOpenState = ref(false)

const {
  open: addGiftOpen,
  discardConfirmOpen: discardAddGiftConfirmOpen,
  confirmDiscard: confirmDiscardAddGift,
} = useDiscardableDialog(addGiftOpenState, () => addGiftFormRef.value?.isDirty() ?? false)

async function handleAddGift(fields: GiftInsert, giftRecipients: GiftRecipientInput[]) {
  const created = await addGift(fields, giftRecipients)
  if (created && giftRecipients.some((r) => r.recipientId === selectedRecipientId.value)) {
    giftsPanelRef.value?.refetch()
  }
  return created
}

function openAddGift() {
  addMenuOpen.value = false
  addGiftOpen.value = true
}

function openAddRecipient() {
  addMenuOpen.value = false
  addRecipientOpen.value = true
}

const selectedRecipientName = computed(
  () => recipients.value.find((recipient) => recipient.id === selectedRecipientId.value)?.name ?? '',
)

function handleSelectRecipient(id: string) {
  selectedRecipientId.value = id
}

function handleBackToRecipients() {
  selectedRecipientId.value = null
}

watch(user, async (loggedIn) => {
  if (loggedIn) {
    await nextTick()
    headingRef.value?.focus()
  }
})

watch(selectedRecipientId, async (id) => {
  if (!id) {
    await nextTick()
    recipientsHeadingRef.value?.focus()
  }
})

function handleSignOut() {
  signOut().catch(() => {})
}

function handleRecipientCreated() {
  addRecipientOpen.value = false
}
</script>

<template>
  <SignInForm v-if="!user" />
  <main v-else class="min-h-screen bg-background text-foreground p-4">
    <div class="max-w-sm mx-auto flex flex-col gap-6">
      <div class="flex items-center justify-between">
        <h1
          ref="headingRef"
          tabindex="-1"
          class="text-2xl font-semibold rounded focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
        >
          Christmas App
        </h1>
        <Button type="button" size="sm" @click="addMenuOpen = true">
          Add
          <PlusIcon />
        </Button>
      </div>

      <GiftsPanel
        v-if="selectedRecipientId"
        ref="giftsPanelRef"
        :key="selectedRecipientId"
        :recipient-id="selectedRecipientId"
        :recipient-name="selectedRecipientName"
        @back="handleBackToRecipients"
      />
      <section v-else class="flex flex-col gap-3">
        <h2
          ref="recipientsHeadingRef"
          tabindex="-1"
          class="text-lg font-medium rounded focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
        >
          Recipients
        </h2>
        <RecipientList @select="handleSelectRecipient" />
      </section>

      <Button type="button" variant="ghost" class="self-start" @click="handleSignOut">Sign out</Button>
    </div>

    <ResponsiveDialog v-model:open="addMenuOpen" title="Add" description="Choose what you'd like to add.">
      <div class="flex flex-col gap-1">
        <Button type="button" variant="ghost" size="lg" class="justify-start" @click="openAddGift">
          <GiftIcon />
          Gift
        </Button>
        <Button type="button" variant="ghost" size="lg" class="justify-start" @click="openAddRecipient">
          <UserIcon />
          Recipient
        </Button>
      </div>
    </ResponsiveDialog>

    <ResponsiveDialog
      v-model:open="addRecipientOpen"
      title="Add recipient"
      description="Track gifts for someone new this year."
    >
      <RecipientForm @created="handleRecipientCreated" />
    </ResponsiveDialog>

    <ResponsiveDialog
      v-model:open="addGiftOpen"
      title="Add gift"
      description="Track a gift for one or more recipients."
    >
      <GiftForm
        ref="addGiftFormRef"
        id-scope="dashboard"
        :add-gift="handleAddGift"
        :loading="addGiftLoading"
        :error="addGiftError"
        :recipients="recipients"
        :current-recipient-id="selectedRecipientId"
      />
    </ResponsiveDialog>

    <ConfirmDialog
      v-model:open="discardAddGiftConfirmOpen"
      title="Discard unsaved changes?"
      description="You have unsaved changes to this gift. Closing now will discard them."
      cancel-label="Keep editing"
      confirm-label="Discard changes"
      @confirm="confirmDiscardAddGift"
    />
  </main>
</template>
