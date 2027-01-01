<script setup lang="ts">
// 国风封面：优先运营自定义封面（src，来自分类 coverUrl）；否则用原型稿提取的分类图按 seed 轮换；
// 无图时回落到分类渐变 + 多层远山剪影 + 宣纸噪点 + 墨晕暗角 + 毛笔题字。纯前端素材，无外部依赖。
import { computed } from 'vue'
import { visualOf, pickVisualImage } from '@/utils/categoryVisual'

const props = withDefaults(
  defineProps<{
    categoryKey: string
    title?: string
    height?: string
    showGlyph?: boolean
    seed?: number | string
    /** 运营上传的自定义封面地址；为空时回落内置分类图池 */
    src?: string
  }>(),
  { title: '', height: '100%', showGlyph: true, seed: undefined, src: undefined },
)

const visual = computed(() => visualOf(props.categoryKey))
const coverImg = computed(() => props.src || pickVisualImage(props.categoryKey, props.seed))
</script>

<template>
  <div class="cat-cover" :style="{ background: visual.gradient, height }">
    <!-- 真实照片层 -->
    <img v-if="coverImg" :src="coverImg" class="cat-cover__img" alt="" loading="lazy" />
    <!-- 无图回落：多层远山剪影 -->
    <svg v-else class="cat-cover__texture" viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M0 64 L14 52 L26 60 L40 44 L54 58 L68 40 L82 56 L96 46 L110 60 L124 42 L138 57 L152 47 L166 59 L180 48 L192 56 L200 50 L200 120 L0 120 Z"
        fill="rgba(255,255,255,0.10)"
      />
      <path
        d="M0 92 L30 70 L52 82 L82 56 L112 78 L140 60 L170 76 L200 62 L200 120 L0 120 Z"
        fill="rgba(255,255,255,0.14)"
      />
      <path
        d="M0 104 L40 88 L78 98 L120 84 L160 96 L200 86 L200 120 L0 120 Z"
        fill="rgba(16,42,61,0.20)"
      />
    </svg>
    <!-- 墨晕暗角：中心透、四周沉，题字/标签更聚焦 -->
    <div class="cat-cover__vignette" aria-hidden="true" />
    <span v-if="!coverImg && showGlyph" class="cat-cover__glyph brush-title">{{ visual.glyph }}</span>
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

  // 宣纸颗粒覆膜：data-URI 预渲染噪声，替代实时 feTurbulence（同屏多实例时省光栅化开销）
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    @include paper-grain(0.14);
  }

  &__img {
    position: absolute;
    inset: 0;
    z-index: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__texture {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  &__vignette {
    position: absolute;
    inset: 0;
    z-index: 1;
    background: radial-gradient(120% 90% at 50% 42%, transparent 58%, rgba(16, 42, 61, 0.20) 100%);
    pointer-events: none;
  }

  &__glyph {
    position: relative;
    z-index: 1;
    font-size: 44px;
    color: rgba(255, 254, 251, 0.92);
    text-shadow: 0 2px 10px rgba(16, 42, 61, 0.35);
  }

  &__title {
    position: absolute;
    left: $sp-3;
    bottom: $sp-2;
    z-index: 3;
    font-size: $fs-xs;
    color: rgba(255, 254, 251, 0.92);
    letter-spacing: 0.05em;
    text-shadow: 0 1px 4px rgba(16, 42, 61, 0.4);
  }
}
</style>
