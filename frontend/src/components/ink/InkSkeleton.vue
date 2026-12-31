<script setup lang="ts">
// 骨架占位：加载态脉冲块
withDefaults(
  defineProps<{
    width?: string
    height?: string
    radius?: string
  }>(),
  { width: '100%', height: '16px', radius: '' },
)
</script>

<template>
  <div
    class="ink-skeleton"
    :style="{ width, height, borderRadius: radius || undefined }"
    aria-hidden="true"
  />
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.ink-skeleton {
  background: linear-gradient(90deg, #e3ecf2 25%, rgba(173, 203, 223, 0.45) 37%, #e3ecf2 63%);
  background-size: 400% 100%;
  animation: ink-shimmer 1.4s ease infinite;

  @keyframes ink-shimmer {
    0% {
      background-position: 100% 0;
    }
    100% {
      background-position: 0 0;
    }
  }
}
</style>
