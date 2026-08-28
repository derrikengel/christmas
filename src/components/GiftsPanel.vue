<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { useGifts } from '../composables/useGifts'
import { useRecipients } from '../composables/useRecipients'
import GiftList from './GiftList.vue'
import GiftForm from './GiftForm.vue'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

const props = withDefaults(
  defineProps<{
    recipientId: string
    recipientName?: string
  }>(),
  {
    recipientName: '',
  },
)

const emit = defineEmits<{
  back: []
}>()

const {
  gifts,
  returnedGifts,
  fetchLoading,
  fetchError,
  addLoading,
  addError,
  updateLoading,
  updateError,
  deleteLoading,
  deleteError,
  fetchGifts,
  addGift,
  updateGift,
  deleteGift,
} = useGifts(props.recipientId)

const { recipients, fetchRecipients } = useRecipients()

const headingRef = ref<HTMLElement | null>(null)

onMounted(async () => {
  fetchGifts()
  // useRecipients() is a singleton usually already populated by RecipientList.vue before this
  // panel can be reached — fetch explicitly anyway so the recipient picker doesn't silently
  // render empty if that mount-order assumption ever changes (e.g. a future deep link).
  fetchRecipients()
  await nextTick()
  headingRef.value?.focus()
})

function handleBack() {
  emit('back')
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between">
      <h2
        ref="headingRef"
        tabindex="-1"
        class="text-lg font-medium rounded focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none"
      >
        Gifts for {{ recipientName }}
      </h2>
      <Button type="button" variant="outline" size="sm" @click="handleBack">
        Back to recipients
      </Button>
    </div>

    <GiftList
      :gifts="gifts"
      :returned-gifts="returnedGifts"
      :loading="fetchLoading"
      :error="fetchError || deleteError"
      :update-loading="updateLoading"
      :update-error="updateError"
      :delete-loading="deleteLoading"
      :update-gift="updateGift"
      :delete-gift="deleteGift"
      :recipients="recipients"
      :current-recipient-id="recipientId"
    />

    <Separator />

    <section class="flex flex-col gap-3">
      <h3 class="text-sm font-medium text-muted-foreground">Add a gift</h3>
      <GiftForm
        :add-gift="addGift"
        :update-gift="null"
        :loading="addLoading"
        :error="addError"
        :recipients="recipients"
        :current-recipient-id="recipientId"
      />
    </section>
  </div>
</template>
