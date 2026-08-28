<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue'
import { useAuth } from './composables/useAuth'
import { useRecipients } from './composables/useRecipients'
import SignInForm from './components/SignInForm.vue'
import RecipientList from './components/RecipientList.vue'
import RecipientForm from './components/RecipientForm.vue'
import GiftsPanel from './components/GiftsPanel.vue'

const { user, signOut } = useAuth()
const { recipients } = useRecipients()

const headingRef = ref<HTMLElement | null>(null)
const recipientsHeadingRef = ref<HTMLElement | null>(null)
const selectedRecipientId = ref<string | null>(null)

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
</script>

<template>
  <SignInForm v-if="!user" />
  <main v-else class="min-h-screen bg-neutral-50 text-neutral-900 p-4">
    <div class="max-w-sm mx-auto space-y-6">
      <div class="flex items-center justify-between">
        <h1
          ref="headingRef"
          tabindex="-1"
          class="text-2xl font-semibold rounded focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2 focus:outline-none"
        >
          Christmas App
        </h1>
        <button
          type="button"
          class="bg-neutral-900 text-white rounded px-3 py-2"
          @click="handleSignOut"
        >
          Sign out
        </button>
      </div>

      <GiftsPanel
        v-if="selectedRecipientId"
        :key="selectedRecipientId"
        :recipient-id="selectedRecipientId"
        :recipient-name="selectedRecipientName"
        @back="handleBackToRecipients"
      />
      <section v-else class="space-y-3">
        <h2
          ref="recipientsHeadingRef"
          tabindex="-1"
          class="text-lg font-medium rounded focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2 focus:outline-none"
        >
          Recipients
        </h2>
        <RecipientList @select="handleSelectRecipient" />
        <RecipientForm />
      </section>
    </div>
  </main>
</template>
