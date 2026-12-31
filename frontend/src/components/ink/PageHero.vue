<script setup lang="ts">
// 内页大 Hero：与首页同源——全局固定山水底 + 顶部纸罩，毛笔标题 + 朱砂竖章 +  slogan + sub
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    sub?: string
    seal?: string
    brush?: boolean
    backgroundImage?: string
    compact?: boolean
  }>(),
  { subtitle: '', sub: '', seal: '拾遗', brush: true, backgroundImage: '', compact: false },
)

// 毛笔字体缺 U+00B7 与拉丁字形：间隔号走 sans 小中点，拉丁字符回退无衬线粗体
const titleParts = computed(() => props.title.split(/(·|[A-Za-z0-9]+)/))
const sloganParts = computed(() => props.subtitle.split(/(·)/))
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
          <span v-if="part === '·'" class="page-hero__sep" aria-hidden="true">·</span>
          <span v-else-if="/^[A-Za-z0-9]+$/.test(part)" class="page-hero__latin">{{ part }}</span>
          <template v-else>{{ part }}</template>
        </template>
        <span v-if="seal" class="page-hero__seal">{{ seal }}</span>
      </h1>
      <p v-if="subtitle" class="page-hero__slogan">
        <template v-for="(part, i) in sloganParts" :key="i">
          <i v-if="part === '·'" class="page-hero__dot">·</i>
          <template v-else>{{ part }}</template>
        </template>
      </p>
      <p v-if="sub" class="page-hero__sub">—— {{ sub }} ——</p>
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
  margin-top: calc(-1 * #{$header-height});
  padding-top: $header-height;
  min-height: 392px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  overflow: hidden;

  // 自定义底图（装修树上传）时才铺图，默认透出全局固定山水层
  &[style*='background-image'] {
    background-size: cover;
    background-position: center 30%;
  }

  // 顶部纸罩压暗保证标题可读，底部完全透明与全局背景无缝衔接
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg,
      rgba(245, 249, 252, 0.45) 0%,
      rgba(245, 249, 252, 0.08) 42%,
      rgba(238, 244, 248, 0) 76%);
    pointer-events: none;
  }

  &--compact {
    min-height: 300px;

    .page-hero__inner {
      padding: 36px 24px 42px;
    }
  }

  &__inner {
    position: relative;
    z-index: 2;
    padding: 46px 24px 58px;
  }

  &__title {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    font-size: 66px;
    line-height: 1.1;
    color: $color-ink-900;
    letter-spacing: 0.1em;
    text-shadow: 0 2px 14px rgba(255, 255, 255, 0.75);
  }

  &__seal {
    align-self: flex-start;
    margin-top: 8px;
    width: 26px;
    height: 34px;
    padding-block: 3px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(160deg, #d4503f, $color-cinnabar-600);
    color: #fff7f0;
    font-family: $font-brush;
    font-size: 15px;
    line-height: 1.05;
    writing-mode: vertical-rl;
    border-radius: $radius-sm;
    box-shadow: inset 0 0 0 1.5px rgba(255, 240, 235, 0.55), 0 2px 6px rgba(169, 50, 38, 0.35);
    letter-spacing: 0;
  }

  &__sep {
    font-family: $font-sans;
    font-size: 0.34em;
    font-weight: 400;
    letter-spacing: 0;
    margin: 0 0.1em;
    align-self: center;
  }

  &__latin {
    font-family: $font-sans;
    font-weight: 800;
    letter-spacing: 0.04em;
  }

  &__slogan {
    margin-top: 14px;
    font-size: 23px;
    font-weight: 700;
    color: $color-ink-800;
    letter-spacing: 0.06em;
  }
  &__dot {
    font-style: normal;
    color: $color-primary-500;
    margin-inline: 10px;
  }

  &__sub {
    margin-top: 10px;
    font-size: 14.5px;
    color: $color-ink-600;
    letter-spacing: 0.12em;
  }

  &__actions {
    margin-top: $sp-6;
    display: flex;
    justify-content: center;
    gap: $sp-3;
    flex-wrap: wrap;
  }

  @include respond-to(tablet) {
    min-height: 0;
    margin-top: 0;
    padding-top: 0;

    &__inner {
      padding: 26px 16px 34px;
    }
    &__title {
      font-size: 46px;
      gap: 10px;
    }
    &__slogan {
      font-size: 16.5px;
      margin-top: 10px;
    }
    &__dot {
      margin-inline: 5px;
    }
    &__sub {
      font-size: 10.5px;
      letter-spacing: 0;
      line-height: 1.8;
    }
    &--compact {
      min-height: 0;
      .page-hero__inner {
        padding: 22px 16px 28px;
      }
      .page-hero__title {
        font-size: 38px;
      }
    }
  }
}
</style>