<script setup>
import { ref, watch, nextTick } from 'vue'
import { useAuth } from './composables/useAuth.js'
import SignInForm from './components/SignInForm.vue'
import RecipientList from './components/RecipientList.vue'
import RecipientForm from './components/RecipientForm.vue'

const { user, signOut } = useAuth()

const headingRef = ref(null)
const selectedRecipientId = ref(null)

function handleSelectRecipient(id) {
  selectedRecipientId.value = id
}

watch(user, async (loggedIn) => {
  if (loggedIn) {
    await nextTick()
    headingRef.value?.focus()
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

      <section class="space-y-3">
        <h2 class="text-lg font-medium">Recipients</h2>
        <RecipientList @select="handleSelectRecipient" />
        <RecipientForm />
      </section>
    </div>
  </main>
</template>
