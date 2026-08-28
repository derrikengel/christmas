<script setup lang="ts">
import { onMounted } from 'vue'
import { useRecipients } from '../composables/useRecipients'

const emit = defineEmits<{
  select: [id: string]
}>()

const { recipients, fetchLoading, fetchError, fetchRecipients } = useRecipients()

onMounted(() => {
  fetchRecipients()
})
</script>

<template>
  <div class="space-y-2">
    <span role="status" class="sr-only">{{ fetchLoading ? 'Loading recipients…' : '' }}</span>
    <p v-if="fetchLoading && recipients.length === 0" class="text-sm text-neutral-500">
      Loading recipients…
    </p>
    <p v-if="fetchError" role="alert" class="text-red-600 text-sm">{{ fetchError }}</p>
    <p v-if="!fetchLoading && recipients.length === 0 && !fetchError" class="text-sm text-neutral-500">
      No recipients yet. Add one below.
    </p>

    <ul v-if="recipients.length > 0" class="divide-y divide-neutral-200">
      <li v-for="recipient in recipients" :key="recipient.id">
        <button
          type="button"
          class="w-full text-left px-3 py-2 hover:bg-neutral-100"
          @click="emit('select', recipient.id)"
        >
          {{ recipient.name }}
        </button>
      </li>
    </ul>
  </div>
</template>
