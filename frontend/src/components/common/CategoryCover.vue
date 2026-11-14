<script setup lang="ts">
// 国风占位封面：分类渐变 + 多层远山剪影 + 宣纸噪点 + 墨晕暗角 + 毛笔题字；
// 有真实 cover 时由父级覆盖。纯内联 SVG/滤镜，无外部图片依赖。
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
// 同一 categoryKey 得到稳定 filter id，避免同页多实例 id 冲突
const filterId = computed(() => `cat-grain-${props.categoryKey}`)
</script>

<template>
  <div class="cat-cover" :style="{ background: visual.gradient, height }">
    <svg class="cat-cover__texture" viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter :id="filterId" x="0" y="0" width="100%" height="100%">
          <!-- 宣纸颗粒：低频 fractalNoise，低透明度叠加，模拟纸面纤维 -->
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.1  0 0 0 0 0.16  0 0 0 0 0.2  0 0 0 0.5 0" result="grain" />
          <feComposite in="grain" in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <!-- 最远山：淡墨，峰峦更密 -->
      <path
        d="M0 64 L14 52 L26 60 L40 44 L54 58 L68 40 L82 56 L96 46 L110 60 L124 42 L138 57 L152 47 L166 59 L180 48 L192 56 L200 50 L200 120 L0 120 Z"
        fill="rgba(255,255,255,0.10)"
      />
      <!-- 中景山 -->
      <path
        d="M0 92 L30 70 L52 82 L82 56 L112 78 L140 60 L170 76 L200 62 L200 120 L0 120 Z"
        fill="rgba(255,255,255,0.14)"
      />
      <!-- 近景山脊：浓墨压底 -->
      <path
        d="M0 104 L40 88 L78 98 L120 84 L160 96 L200 86 L200 120 L0 120 Z"
        fill="rgba(16,42,61,0.20)"
      />
      <!-- 纸面噪点覆膜 -->
      <rect width="200" height="120" :filter="`url(#${filterId})`" opacity="0.18" />
    </svg>
    <!-- 墨晕暗角：中心透、四周沉，题字更聚焦 -->
    <div class="cat-cover__vignette" aria-hidden="true" />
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

  &__vignette {
    position: absolute;
    inset: 0;
    background: radial-gradient(120% 90% at 50% 42%, transparent 55%, rgba(16, 42, 61, 0.22) 100%);
    pointer-events: none;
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
