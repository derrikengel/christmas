<script setup lang="ts">
import { ref } from 'vue'
import { useRecipients } from '../composables/useRecipients'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldGroup, FieldLabel, FieldError } from '@/components/ui/field'

const emit = defineEmits<{
  created: []
}>()

const { createLoading, createError, createRecipient } = useRecipients()

const name = ref('')
const nameInput = ref<InstanceType<typeof Input> | null>(null)

async function handleSubmit() {
  const created = await createRecipient(name.value)
  if (created) {
    name.value = ''
    nameInput.value?.focus()
    emit('created')
  }
}
</script>

<template>
  <form @submit.prevent="handleSubmit">
    <FieldGroup>
      <Field :data-invalid="!!createError">
        <FieldLabel for="recipient-name">Recipient name</FieldLabel>
        <Input
          id="recipient-name"
          ref="nameInput"
          v-model="name"
          type="text"
          autocomplete="off"
          required
          :aria-invalid="!!createError"
        />
        <FieldError v-if="createError">{{ createError }}</FieldError>
      </Field>

      <Field>
        <Button type="submit" :disabled="createLoading">
          {{ createLoading ? 'Adding…' : 'Add recipient' }}
        </Button>
        <span role="status" class="sr-only">{{ createLoading ? 'Adding…' : '' }}</span>
      </Field>
    </FieldGroup>
  </form>
</template>
