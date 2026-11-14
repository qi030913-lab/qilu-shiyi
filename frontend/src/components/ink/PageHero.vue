<script setup lang="ts">
// 页面顶部 Hero：水墨渐变背景（后续可替换为 AI 山水纹理图）+ 毛笔标题 + 副标题
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    brush?: boolean
    backgroundImage?: string
    compact?: boolean
  }>(),
  { subtitle: '', brush: true, backgroundImage: '', compact: false },
)

// 毛笔字体（LiSu/STKaiti 等）常缺 U+00B7，会渲染成满 em 黑盒；拆分后给间隔号单独走 sans
const titleParts = computed(() => props.title.split(/(·)/))
</script>

<template>
  <section
    class="page-hero"
    :class="{ 'page-hero--compact': compact }"
    :style="backgroundImage ? { backgroundImage: `url(${backgroundImage})` } : {}"
  >
    <div class="page-hero__inner container">
      <h1 :class="['page-hero__title', { 'brush-title': brush }]">
        <template v-for="(part, i) in titleParts" :key="i">
          <span v-if="part === '·'" class="page-hero__dot" aria-hidden="true">·</span>
          <template v-else>{{ part }}</template>
        </template>
      </h1>
      <p v-if="subtitle" class="page-hero__subtitle song-text">{{ subtitle }}</p>
      <div v-if="$slots.default" class="page-hero__actions">
        <slot />
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.page-hero {
  position: relative;
  padding: $sp-16 0 $sp-12;
  text-align: center;
  overflow: hidden;
  // 水墨青蓝渐变占位，模拟远山层叠；纹理图就绪后由 backgroundImage 覆盖
  background:
    radial-gradient(1200px 380px at 50% -80px, rgba(125, 170, 200, 0.35), transparent),
    linear-gradient(180deg, $color-primary-50 0%, $color-paper-100 100%);

  // 宣纸颗粒覆膜：与首页 Hero/CategoryCover 同源 feTurbulence 参数
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    @include paper-grain(0.1);
  }

  // 底部两层淡墨远山脊，内页也有水墨山水意境（data-URI，零外部请求）
  &::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 130px;
    pointer-events: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 130' preserveAspectRatio='none'%3E%3Cpath d='M0 96 L140 60 L300 86 L470 40 L640 80 L820 34 L1000 76 L1180 48 L1320 78 L1440 58 L1440 130 L0 130 Z' fill='%232f6d96' fill-opacity='0.07'/%3E%3Cpath d='M0 112 L180 84 L360 104 L560 76 L760 106 L960 78 L1160 104 L1320 88 L1440 100 L1440 130 L0 130 Z' fill='%231a4563' fill-opacity='0.09'/%3E%3C/svg%3E");
    background-size: 100% 100%;
    background-repeat: no-repeat;
  }

  &--compact {
    padding: $sp-10 0 $sp-8;

    &::after {
      height: 84px;
      opacity: 0.8;
    }
  }

  &__inner {
    position: relative;
    z-index: 1;
  }

  &__title {
    font-size: $fs-hero;
    color: $color-ink-900;
    margin-bottom: $sp-4;

    @include respond-to(md) {
      font-size: $fs-4xl;
    }
  }

  // 间隔号单独走 sans：毛笔字体缺 U+00B7 时退化为满 em 黑盒，小字号中点才符合设计
  &__dot {
    font-family: $font-sans;
    font-size: 0.46em;
    font-weight: 400;
    vertical-align: middle;
    margin: 0 0.18em;
    color: $color-ink-500;
  }

  &__subtitle {
    font-size: $fs-lg;
    color: $color-ink-600;
    letter-spacing: 0.06em;

    @include respond-to(md) {
      font-size: $fs-base;
    }
  }

  &__actions {
    margin-top: $sp-6;
    display: flex;
    justify-content: center;
    gap: $sp-3;
    flex-wrap: wrap;
  }
}
</style>
