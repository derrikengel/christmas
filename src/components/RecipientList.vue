<script setup lang="ts">
import { onMounted } from 'vue'
import { useRecipients } from '../composables/useRecipients'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'

const emit = defineEmits<{
  select: [id: string]
}>()

const { recipients, fetchLoading, fetchError, fetchRecipients } = useRecipients()

onMounted(() => {
  fetchRecipients()
})
</script>

<template>
  <div class="flex flex-col gap-2">
    <span role="status" class="sr-only">{{ fetchLoading ? 'Loading recipients…' : '' }}</span>

    <div v-if="fetchLoading && recipients.length === 0" class="flex flex-col gap-2">
      <Skeleton class="h-10 w-full" />
      <Skeleton class="h-10 w-full" />
    </div>

    <Alert v-if="fetchError" variant="destructive">
      <AlertDescription>{{ fetchError }}</AlertDescription>
    </Alert>

    <p v-if="!fetchLoading && recipients.length === 0 && !fetchError" class="text-sm text-muted-foreground">
      No recipients yet. Add one to get started.
    </p>

    <div v-if="recipients.length > 0" class="flex flex-col gap-1">
      <Button
        v-for="recipient in recipients"
        :key="recipient.id"
        type="button"
        variant="ghost"
        class="justify-start"
        @click="emit('select', recipient.id)"
      >
        {{ recipient.name }}
      </Button>
    </div>
  </div>
</template>
