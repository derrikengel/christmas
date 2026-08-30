<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { Dialog, DialogScrollContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer'

defineProps<{
  title: string
  description: string
}>()

const open = defineModel<boolean>('open', { default: false })

// Mobile is ~85% of usage (see UX.md) — this is the default for every modal in the app, not a
// one-off: below the breakpoint it's a bottom drawer (reachable one-handed), at/above it's a
// centered dialog.
const isDesktop = useMediaQuery('(min-width: 768px)')
</script>

<template>
  <Dialog v-if="isDesktop" v-model:open="open">
    <DialogScrollContent>
      <DialogHeader>
        <DialogTitle>{{ title }}</DialogTitle>
        <DialogDescription>{{ description }}</DialogDescription>
      </DialogHeader>
      <slot />
    </DialogScrollContent>
  </Dialog>
  <Drawer v-else v-model:open="open">
    <DrawerContent>
      <DrawerHeader>
        <DrawerTitle>{{ title }}</DrawerTitle>
        <DrawerDescription>{{ description }}</DrawerDescription>
      </DrawerHeader>
      <div class="px-4 pb-4">
        <slot />
      </div>
    </DrawerContent>
  </Drawer>
</template>
