<script setup lang="ts">
import type { AcceptableValue } from 'reka-ui'
import type { SelectValueProps } from 'reka-ui'
import { SelectValue } from 'reka-ui'

const props = defineProps<SelectValueProps>()

defineSlots<{
  default(props: { selectedLabel: string[]; modelValue: AcceptableValue | AcceptableValue[] | undefined }): unknown
}>()
</script>

<template>
  <SelectValue
    v-slot="{ selectedLabel, modelValue }"
    data-slot="select-value"
    v-bind="props"
  >
    <slot :selected-label="selectedLabel" :model-value="modelValue">
      {{ selectedLabel.length ? selectedLabel.join(', ') : props.placeholder }}
    </slot>
  </SelectValue>
</template>
