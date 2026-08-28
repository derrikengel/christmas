<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import { useGifts } from '../composables/useGifts'
import { useRecipients } from '../composables/useRecipients'
import GiftList from './GiftList.vue'
import GiftForm from './GiftForm.vue'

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
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h2
        ref="headingRef"
        tabindex="-1"
        class="text-lg font-medium rounded focus:ring-2 focus:ring-neutral-900 focus:ring-offset-2 focus:outline-none"
      >
        Gifts for {{ recipientName }}
      </h2>
      <button
        type="button"
        class="text-sm border border-neutral-300 rounded px-3 py-2"
        @click="handleBack"
      >
        Back to recipients
      </button>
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

    <section class="space-y-3">
      <h3 class="text-sm font-medium text-neutral-700">Add a gift</h3>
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
