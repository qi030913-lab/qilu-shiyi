<script setup lang="ts">
// 页面顶部 Hero：水墨渐变背景（后续可替换为 AI 山水纹理图）+ 毛笔标题 + 副标题
withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    brush?: boolean
    backgroundImage?: string
    compact?: boolean
  }>(),
  { subtitle: '', brush: true, backgroundImage: '', compact: false },
)
</script>

<template>
  <section
    class="page-hero"
    :class="{ 'page-hero--compact': compact }"
    :style="backgroundImage ? { backgroundImage: `url(${backgroundImage})` } : {}"
  >
    <div class="page-hero__inner container">
      <h1 :class="['page-hero__title', { 'brush-title': brush }]">{{ title }}</h1>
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

  &--compact {
    padding: $sp-10 0 $sp-8;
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
