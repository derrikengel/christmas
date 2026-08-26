<script setup>
import { ref, watch, nextTick } from 'vue'
import { useAuth } from './composables/useAuth.js'
import SignInForm from './components/SignInForm.vue'

const { user, signOut } = useAuth()

const headingRef = ref(null)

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
  <main v-else class="min-h-screen flex items-center justify-center bg-neutral-50 text-neutral-900">
    <div class="text-center space-y-4">
      <h1 ref="headingRef" tabindex="-1" class="text-2xl font-semibold">Christmas App</h1>
      <button
        type="button"
        class="bg-neutral-900 text-white rounded px-3 py-2"
        @click="handleSignOut"
      >
        Sign out
      </button>
    </div>
  </main>
</template>
