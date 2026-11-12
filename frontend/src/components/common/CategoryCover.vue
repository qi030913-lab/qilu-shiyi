<script setup lang="ts">
// 国风占位封面：分类渐变 + 宣纸纹理 + 毛笔题字；有真实 cover 时由父级覆盖
import { computed } from 'vue'
import { visualOf } from '@/utils/categoryVisual'

const props = withDefaults(
  defineProps<{
    categoryKey: string
    title?: string
    height?: string
    showGlyph?: boolean
  }>(),
  { title: '', height: '100%', showGlyph: true },
)

const visual = computed(() => visualOf(props.categoryKey))
</script>

<template>
  <div class="cat-cover" :style="{ background: visual.gradient, height }">
    <!-- 宣纸噪点与远山剪影，补足水墨质感 -->
    <svg class="cat-cover__texture" viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 92 L30 70 L52 82 L82 56 L112 78 L140 60 L170 76 L200 62 L200 120 L0 120 Z" fill="rgba(255,255,255,0.14)" />
      <path d="M0 104 L40 88 L78 98 L120 84 L160 96 L200 86 L200 120 L0 120 Z" fill="rgba(16,42,61,0.18)" />
    </svg>
    <span v-if="showGlyph" class="cat-cover__glyph brush-title">{{ visual.glyph }}</span>
    <span v-if="title" class="cat-cover__title">{{ title }}</span>
    <slot />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.cat-cover {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;

  &__texture {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  &__glyph {
    position: relative;
    font-size: 44px;
    color: rgba(255, 254, 251, 0.92);
    text-shadow: 0 2px 10px rgba(16, 42, 61, 0.35);
    z-index: 1;
  }

  &__title {
    position: absolute;
    left: $sp-3;
    bottom: $sp-2;
    z-index: 1;
    font-size: $fs-xs;
    color: rgba(255, 254, 251, 0.85);
    letter-spacing: 0.05em;
  }
}
</style>
