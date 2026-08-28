<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAuth } from '../composables/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Field, FieldGroup, FieldLabel, FieldError } from '@/components/ui/field'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'

const { signIn, loading, error } = useAuth()

const email = ref('')
const password = ref('')
const emailInput = ref<InstanceType<typeof Input> | null>(null)

async function handleSubmit() {
  await signIn(email.value, password.value)
}

onMounted(() => {
  emailInput.value?.focus()
})
</script>

<template>
  <main class="min-h-screen flex items-center justify-center bg-background text-foreground p-4">
    <Card class="w-full max-w-sm">
      <CardHeader>
        <CardTitle class="text-2xl text-center">Sign in</CardTitle>
      </CardHeader>
      <CardContent>
        <form @submit.prevent="handleSubmit">
          <FieldGroup>
            <Field :data-invalid="!!error">
              <FieldLabel for="email">Email</FieldLabel>
              <Input
                id="email"
                ref="emailInput"
                v-model="email"
                type="email"
                autocomplete="email"
                required
                :aria-invalid="!!error"
              />
            </Field>

            <Field :data-invalid="!!error">
              <FieldLabel for="password">Password</FieldLabel>
              <Input
                id="password"
                v-model="password"
                type="password"
                autocomplete="current-password"
                required
                :aria-invalid="!!error"
              />
            </Field>

            <Field>
              <Button type="submit" :disabled="loading">
                {{ loading ? 'Signing in…' : 'Sign in' }}
              </Button>
              <span role="status" class="sr-only">{{ loading ? 'Signing in…' : '' }}</span>
            </Field>

            <FieldError v-if="error">{{ error }}</FieldError>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  </main>
</template>
