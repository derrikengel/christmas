<script setup lang="ts">
import { ref } from 'vue'
import { useRecipients } from '../composables/useRecipients'

const { createLoading, createError, createRecipient } = useRecipients()

const name = ref('')
const nameInput = ref<HTMLInputElement | null>(null)

async function handleSubmit() {
  const created = await createRecipient(name.value)
  if (created) {
    name.value = ''
    nameInput.value?.focus()
  }
}
</script>

<template>
  <form class="space-y-3" @submit.prevent="handleSubmit">
    <div class="space-y-1">
      <label for="recipient-name" class="block text-sm font-medium">Recipient name</label>
      <input
        id="recipient-name"
        ref="nameInput"
        v-model="name"
        type="text"
        autocomplete="off"
        required
        :aria-invalid="!!createError"
        :aria-describedby="createError ? 'recipient-name-error' : undefined"
        class="w-full border border-neutral-300 rounded px-3 py-2"
      />
    </div>

    <button
      type="submit"
      :disabled="createLoading"
      class="w-full bg-neutral-900 text-white rounded px-3 py-2 disabled:opacity-50"
    >
      {{ createLoading ? 'Adding…' : 'Add recipient' }}
    </button>
    <span role="status" class="sr-only">{{ createLoading ? 'Adding…' : '' }}</span>

    <p v-if="createError" id="recipient-name-error" role="alert" class="text-red-600 text-sm">
      {{ createError }}
    </p>
  </form>
</template>
