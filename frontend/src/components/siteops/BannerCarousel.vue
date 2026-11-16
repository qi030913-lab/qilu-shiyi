<script setup lang="ts">
// 首页主视觉运营位轮播：消费公开 /banners（后端按 sortOrder 升序、仅返回启用项）。
// 零激活数据时根节点 v-if 不渲染任何 DOM，保证零行播种下首页视觉零变化；请求失败同样静默缺席。
// 纯手写水墨风轮播，不引 Element Plus，避免公开 chunk 膨胀。
import { onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { getPublicBanners } from '@/api/siteops'
import InkIcon from '@/components/common/InkIcon.vue'
import type { PublicBanner } from '@/types'

const AUTOPLAY_MS = 5000

const banners = ref<PublicBanner[]>([])
const active = ref(0)
const paused = ref(false)
let timer: ReturnType<typeof setInterval> | null = null
let reducedMotion = false

function isInternal(linkUrl: string | null): linkUrl is string {
  return !!linkUrl && linkUrl.startsWith('/') && !linkUrl.startsWith('//')
}

function isExternal(linkUrl: string | null): linkUrl is string {
  return !!linkUrl && /^https?:\/\//.test(linkUrl)
}

function go(index: number) {
  if (!banners.value.length) return
  active.value = (index + banners.value.length) % banners.value.length
}

function startTimer() {
  if (banners.value.length <= 1 || reducedMotion) return
  stopTimer()
  timer = setInterval(() => {
    if (!paused.value) go(active.value + 1)
  }, AUTOPLAY_MS)
}

function stopTimer() {
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
}

onMounted(async () => {
  reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  try {
    // 轮播必须有图：防御性剔除无图 Banner（后端允许 image 为空，空图位在轮播里是坏链）
    banners.value = (await getPublicBanners()).filter((b) => b.imageUrl)
  } catch {
    // Banner 通道故障不阻断首页，轮播保持缺席
    banners.value = []
  }
  if (banners.value.length > 1) startTimer()
})

onUnmounted(stopTimer)
</script>

<template>
  <!-- v-if 守根：无启用 Banner 时零 DOM，匿名 e2e 与既有 Hero 完全不受影响 -->
  <section v-if="banners.length" class="banner-carousel" @mouseenter="paused = true" @mouseleave="paused = false">
    <div class="container banner-carousel__frame">
      <template v-for="(banner, i) in banners" :key="banner.id">
        <RouterLink
          v-if="isInternal(banner.linkUrl)"
          :to="banner.linkUrl"
          class="banner-carousel__slide"
          :class="{ 'is-active': i === active }"
          :aria-hidden="i !== active"
        >
          <img class="banner-carousel__img" :src="banner.imageUrl ?? ''" :alt="banner.title" />
          <p class="banner-carousel__caption">{{ banner.title }}</p>
        </RouterLink>
        <a
          v-else-if="isExternal(banner.linkUrl)"
          :href="banner.linkUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="banner-carousel__slide"
          :class="{ 'is-active': i === active }"
          :aria-hidden="i !== active"
        >
          <img class="banner-carousel__img" :src="banner.imageUrl ?? ''" :alt="banner.title" />
          <p class="banner-carousel__caption">{{ banner.title }}</p>
        </a>
        <div
          v-else
          class="banner-carousel__slide"
          :class="{ 'is-active': i === active }"
          :aria-hidden="i !== active"
        >
          <img class="banner-carousel__img" :src="banner.imageUrl ?? ''" :alt="banner.title" />
          <p class="banner-carousel__caption">{{ banner.title }}</p>
        </div>
      </template>

      <template v-if="banners.length > 1">
        <button class="banner-carousel__arrow banner-carousel__arrow--prev" type="button" aria-label="上一张"
                @click="go(active - 1)">
          <InkIcon name="arrowLeft" :size="18" />
        </button>
        <button class="banner-carousel__arrow banner-carousel__arrow--next" type="button" aria-label="下一张"
                @click="go(active + 1)">
          <InkIcon name="arrowRight" :size="18" />
        </button>
        <div class="banner-carousel__dots" role="tablist">
          <button
            v-for="(banner, i) in banners"
            :key="banner.id"
            type="button"
            role="tab"
            :aria-selected="i === active"
            :aria-label="`第 ${i + 1} 张：${banner.title}`"
            class="banner-carousel__dot"
            :class="{ 'is-active': i === active }"
            @click="go(i)"
          />
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

// 抵消下方 .home-cats 的负 margin（-$sp-10）：有轮播时分类卡恰好贴住轮播底缘，
// 无轮播时组件零 DOM，原 Hero→分类卡叠压关系原样保留
.banner-carousel {
  position: relative;
  z-index: 2;
  margin-bottom: $sp-10;

  &__frame {
    position: relative;
    border-radius: $radius-lg;
    overflow: hidden;
    aspect-ratio: 21 / 8;
    background: $color-paper-300;
    box-shadow: $shadow-base;
  }

  &__slide {
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity 0.6s ease;
    pointer-events: none;

    &.is-active {
      opacity: 1;
      pointer-events: auto;
    }
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__caption {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    margin: 0;
    padding: $sp-8 $sp-5 $sp-4;
    font-size: $fs-md;
    color: #fffefb;
    letter-spacing: 0.06em;
    background: linear-gradient(180deg, transparent, rgba(28, 36, 42, 0.72));
  }

  &__arrow {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    width: 38px;
    height: 38px;
    border-radius: 50%;
    @include flex-center;
    color: #fffefb;
    background: rgba(28, 36, 42, 0.38);
    backdrop-filter: blur(4px);
    opacity: 0;
    transition: opacity 0.25s ease, background 0.25s ease;

    &--prev {
      left: $sp-4;
    }
    &--next {
      right: $sp-4;
    }
  }

  &__frame:hover &__arrow {
    opacity: 1;
  }

  &__arrow:hover {
    background: rgba(28, 36, 42, 0.62);
  }

  &__dots {
    position: absolute;
    left: 50%;
    bottom: $sp-3;
    transform: translateX(-50%);
    display: flex;
    gap: $sp-2;
  }

  &__dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: rgba(253, 251, 245, 0.55);
    transition: width 0.25s ease, background 0.25s ease;

    &.is-active {
      width: 22px;
      border-radius: 4px;
      background: $color-cinnabar-400;
    }
  }

  // 移动端不悬停：箭头常驻隐藏，圆点保留可点；画幅加高防止图片过扁
  @include respond-to(md) {
    &__frame {
      aspect-ratio: 16 / 9;
      border-radius: $radius-base;
    }

    &__arrow {
      display: none;
    }
  }
}
</style>
