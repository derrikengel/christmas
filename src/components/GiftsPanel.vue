<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { useGifts } from '../composables/useGifts'
import { useRecipients } from '../composables/useRecipients'
import GiftList from './GiftList.vue'
import { Button } from '@/components/ui/button'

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
  updateLoading,
  updateError,
  deleteLoading,
  deleteError,
  fetchGifts,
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

// Lets the dashboard's global "Add gift" dialog (a separate useGifts('') instance) refresh this
// panel's own list after adding a gift for the recipient currently being viewed — otherwise a
// gift added that way wouldn't appear here until navigating away and back.
defineExpose({
  refetch: fetchGifts,
})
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
  </div>
</template>
