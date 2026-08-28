<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAuth } from '../composables/useAuth'

const { signIn, loading, error } = useAuth()

const email = ref('')
const password = ref('')
const emailInput = ref<HTMLInputElement | null>(null)

async function handleSubmit() {
  await signIn(email.value, password.value)
}

onMounted(() => {
  emailInput.value?.focus()
})
</script>

<template>
  <main class="min-h-screen flex items-center justify-center bg-neutral-50 text-neutral-900">
    <form class="w-full max-w-sm p-6 space-y-4" @submit.prevent="handleSubmit">
      <h1 class="text-2xl font-semibold text-center">Sign in</h1>

      <div class="space-y-1">
        <label for="email" class="block text-sm font-medium">Email</label>
        <input
          id="email"
          ref="emailInput"
          v-model="email"
          type="email"
          autocomplete="email"
          required
          class="w-full border border-neutral-300 rounded px-3 py-2"
        />
      </div>

      <div class="space-y-1">
        <label for="password" class="block text-sm font-medium">Password</label>
        <input
          id="password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
          class="w-full border border-neutral-300 rounded px-3 py-2"
        />
      </div>

      <button
        type="submit"
        :disabled="loading"
        class="w-full bg-neutral-900 text-white rounded px-3 py-2 disabled:opacity-50"
      >
        {{ loading ? 'Signing in…' : 'Sign in' }}
      </button>
      <span role="status" class="sr-only">{{ loading ? 'Signing in…' : '' }}</span>

      <p v-if="error" role="alert" class="text-red-600 text-sm">{{ error }}</p>
    </form>
  </main>
</template>
