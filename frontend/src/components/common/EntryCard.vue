<script setup lang="ts">
// 文化条目卡：home 首页六列条带 / row 列表页大卡 / grid 竖卡 / strip 侧栏横卡
import { computed, ref } from 'vue'
import type { EntrySummary } from '@/types'
import CategoryCover from './CategoryCover.vue'
import InkIcon from './InkIcon.vue'
import { formatCount } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    entry: EntrySummary
    variant?: 'grid' | 'strip' | 'row' | 'home'
  }>(),
  { variant: 'grid' },
)

const author = computed(() => props.entry.authorName ?? '齐鲁拾遗研学社')

// 封面图渐显：shimmer 占位在图片就位后淡出（ref 回调兜底缓存图不触发 load 的情况）
const coverReady = ref(false)
function onImgRef(el: unknown) {
  const img = el as HTMLImageElement | null
  if (img?.complete && img.naturalWidth > 0) coverReady.value = true
}

// 姓氏字牌底色：与静态高保真版 avatarTone 同哈希同色板
const AVATAR_TONES = ['#2f6d96', '#358a7a', '#b98a48', '#c8402f', '#7a5ca8', '#4d88ae', '#a93226', '#2a6f62']
function avatarTone(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_TONES[h % AVATAR_TONES.length]
}
</script>

<template>
  <!-- 首页条带卡：扁横幅封面 + 标题行描边标签 + 作者 + 右下数据（对照原型 齐鲁拾遗3.jpg） -->
  <RouterLink
    v-if="variant === 'home'"
    :to="`/entries/${entry.id}`"
    class="entry-card entry-card--home"
  >
    <div class="entry-card__cover">
      <img
        v-if="entry.cover"
        :ref="onImgRef"
        :src="entry.cover"
        :alt="entry.title"
        class="entry-card__img"
        :class="{ 'is-ready': coverReady }"
        @load="coverReady = true"
      />
      <CategoryCover v-else :category-key="entry.categoryKey" :seed="entry.id" height="100%" />
      <span class="entry-card__tag entry-card__tag--cover" :class="`cat-${entry.categoryKey}`">
        {{ entry.categoryLabel }}
      </span>
    </div>
    <div class="entry-card__head">
      <h3 class="entry-card__title">{{ entry.title }}</h3>
      <span class="entry-card__tag entry-card__tag--head" :class="`cat-${entry.categoryKey}`">
        {{ entry.categoryLabel }}
      </span>
    </div>
    <div class="entry-card__foot">
      <div class="entry-card__author">
        <span class="entry-card__avatar" :style="{ background: avatarTone(author) }">
          {{ author.charAt(0) }}
        </span>
        <span class="entry-card__author-text">
          <b>{{ author }}</b><template v-if="entry.school"> · {{ entry.school }}</template>
        </span>
      </div>
      <div class="entry-card__meta">
        <span class="entry-card__meta-item"><InkIcon name="eye" :size="15" />{{ formatCount(entry.viewCount) }}</span>
        <span class="entry-card__meta-item"><InkIcon name="heart" :size="15" />{{ formatCount(entry.likeCount) }}</span>
      </div>
    </div>
  </RouterLink>

  <!-- 列表页大卡：左封面右正文（对照 entries.css list-card） -->
  <RouterLink
    v-else-if="variant === 'row'"
    :to="`/entries/${entry.id}`"
    class="entry-card entry-card--row"
  >
    <div class="entry-card__cover">
      <img
        v-if="entry.cover"
        :ref="onImgRef"
        :src="entry.cover"
        :alt="entry.title"
        class="entry-card__img"
        :class="{ 'is-ready': coverReady }"
        @load="coverReady = true"
      />
      <CategoryCover v-else :category-key="entry.categoryKey" :seed="entry.id" height="100%" />
      <span class="entry-card__tag entry-card__tag--solid" :class="`cat-${entry.categoryKey}`">
        {{ entry.categoryLabel }}
      </span>
    </div>
    <div class="entry-card__body">
      <div class="entry-card__title-row">
        <h3 class="entry-card__title">{{ entry.title }}</h3>
        <span class="entry-card__loc">
          <InkIcon name="mapPin" :size="15" />
          山东省 {{ entry.regionName }}
        </span>
      </div>
      <p class="entry-card__desc">{{ entry.summary }}</p>
      <div class="entry-card__meta">
        <span class="entry-card__author">
          <span class="entry-card__avatar" :style="{ background: avatarTone(author) }">
            {{ author.charAt(0) }}
          </span>
          <b>{{ author }}</b>
          <span v-if="entry.school">{{ entry.school }}</span>
        </span>
        <span class="entry-card__stats">
          <span class="entry-card__meta-item"><InkIcon name="eye" :size="16" />{{ formatCount(entry.viewCount) }}</span>
          <span class="entry-card__meta-item"><InkIcon name="heart" :size="16" />{{ formatCount(entry.likeCount) }}</span>
          <span class="entry-card__meta-item"><InkIcon name="edit" :size="16" />{{ formatCount(entry.favoriteCount) }}</span>
        </span>
      </div>
    </div>
  </RouterLink>

  <!-- grid 竖卡 / strip 侧栏横卡 -->
  <RouterLink
    v-else
    :to="`/entries/${entry.id}`"
    class="entry-card card hover-lift"
    :class="`entry-card--${variant}`"
  >
    <div class="entry-card__cover">
      <img
        v-if="entry.cover"
        :ref="onImgRef"
        :src="entry.cover"
        :alt="entry.title"
        class="entry-card__img"
        :class="{ 'is-ready': coverReady }"
        @load="coverReady = true"
      />
      <CategoryCover v-else :category-key="entry.categoryKey" :seed="entry.id" height="100%" />
      <span class="entry-card__tag entry-card__tag--solid" :class="`cat-${entry.categoryKey}`">
        {{ entry.categoryLabel }}
      </span>
    </div>
    <div class="entry-card__body">
      <h3 class="entry-card__title">{{ entry.title }}</h3>
      <p v-if="variant !== 'strip'" class="entry-card__summary">{{ entry.summary }}</p>
      <div class="entry-card__meta">
        <span class="entry-card__loc">
          <InkIcon name="mapPin" :size="13" />
          {{ entry.regionName }}
        </span>
        <span class="entry-card__stats">
          <span class="entry-card__meta-item"><InkIcon name="eye" :size="13" />{{ formatCount(entry.viewCount) }}</span>
          <span class="entry-card__meta-item"><InkIcon name="heart" :size="13" />{{ formatCount(entry.likeCount) }}</span>
        </span>
      </div>
    </div>
  </RouterLink>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

// 七大分类色（与静态高保真版 --cat-* 同源）
.cat-festival { --cat: #c8402f; }
.cat-food { --cat: #b98a48; }
.cat-street { --cat: #8f6733; }
.cat-dialect { --cat: #2f6d96; }
.cat-legend { --cat: #358a7a; }
.cat-memory { --cat: #a93226; }
.cat-innovation { --cat: #7a5ca8; }

.entry-card {
  display: flex;
  overflow: hidden;
  padding: 0;

  // 封面加载占位：墨青 shimmer 底纹，图片渐显就位后自然覆盖
  &__cover {
    background: linear-gradient(90deg, #e3ecf2 25%, rgba(173, 203, 223, 0.45) 37%, #e3ecf2 63%);
    background-size: 400% 100%;
    animation: entry-cover-shimmer 1.4s ease infinite;
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.5s ease, opacity 0.35s ease;
    opacity: 0;

    &.is-ready {
      opacity: 1;
    }
  }

  @keyframes entry-cover-shimmer {
    0% {
      background-position: 100% 0;
    }
    100% {
      background-position: 0 0;
    }
  }

  &__tag {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: $radius-pill;
    font-size: $fs-xs;
    font-weight: 600;
    white-space: nowrap;

    &--solid {
      position: absolute;
      left: 12px;
      top: 12px;
      padding: 5px 13px;
      font-size: 12.5px;
      font-weight: 700;
      color: #fff;
      background: var(--cat, #{$color-primary-500});
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.18);
    }
  }

  &__avatar {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 12px;
    font-weight: 700;
    color: #fff;
    flex: none;
    box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.6);
  }

  &__meta-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: $color-ink-500;
    font-size: $fs-xs;
  }

  // ---------- 首页条带卡 ----------
  &--home {
    flex-direction: column;
    overflow: visible;
    border-radius: $radius-base;
    cursor: pointer;
    transition: transform $transition-base;

    &:hover {
      transform: translateY(-4px);
      .entry-card__img { transform: scale(1.07); }
    }

    .entry-card__cover {
      position: relative;
      aspect-ratio: 3 / 1;
      border-radius: $radius-base;
      overflow: hidden;
      box-shadow: $shadow-xs;
    }
    .entry-card__tag--cover { display: none; }

    .entry-card__head {
      margin-top: 10px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .entry-card__title {
      margin: 0;
      flex: 1 1 auto;
      min-width: 0;
      font-size: 14px;
      font-weight: 700;
      color: $color-ink-900;
      line-height: 1.45;
      @include ellipsis;
    }
    .entry-card__tag--head {
      flex: none;
      padding: 2px 9px;
      border-radius: 8px;
      font-size: 11.5px;
      background: #fff;
      color: var(--cat, #{$color-primary-500});
      border: 1px solid currentColor;
    }

    .entry-card__foot { display: contents; }
    .entry-card__author {
      margin-top: 7px;
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 12px;
      color: $color-ink-500;
      min-width: 0;

      b { color: $color-ink-700; font-weight: 600; }
    }
    .entry-card__author-text {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .entry-card__avatar { width: 26px; height: 26px; font-size: 12px; }
    .entry-card__meta {
      margin-top: 7px;
      display: flex;
      justify-content: flex-end;
      gap: 14px;
    }
  }

  // ---------- 列表页大卡 ----------
  &--row {
    display: grid;
    grid-template-columns: 264px 1fr;
    gap: 20px;
    background: rgba(255, 254, 251, 0.94);
    border: $border-light;
    border-radius: $radius-lg;
    box-shadow: $shadow-xs;
    padding: 16px;
    transition: transform $transition-base, box-shadow $transition-base;

    &:hover {
      transform: translateY(-3px);
      box-shadow: $shadow-base;
      .entry-card__title { color: $color-primary-600; }
    }

    .entry-card__cover {
      position: relative;
      border-radius: $radius-base;
      overflow: hidden;
      min-height: 178px;
    }
    .entry-card__img { position: absolute; inset: 0; }
    .entry-card__body {
      display: flex;
      flex-direction: column;
      min-width: 0;
      padding: 4px 6px 4px 0;
    }
    .entry-card__title-row {
      display: flex;
      align-items: flex-start;
      gap: 12px;
    }
    .entry-card__title {
      font-size: 21px;
      font-weight: 800;
      color: $color-ink-900;
      line-height: 1.4;
      transition: color $transition-base;
    }
    .entry-card__loc {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-left: auto;
      padding-top: 4px;
      font-size: 13px;
      color: $color-ink-500;
      white-space: nowrap;

      :deep(svg) { color: $color-primary-600; }
    }
    .entry-card__desc {
      margin-top: 10px;
      font-size: 14px;
      line-height: 1.85;
      color: $color-ink-600;
      @include ellipsis-multi(2);
    }
    .entry-card__meta {
      margin-top: auto;
      padding-top: 14px;
      display: flex;
      align-items: center;
      gap: 16px;
      font-size: 13px;
      color: $color-ink-500;
    }
    .entry-card__author {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-width: 0;

      b { color: $color-ink-800; font-weight: 700; white-space: nowrap; }
      > span:not(.entry-card__avatar) {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
    .entry-card__stats {
      margin-left: auto;
      display: flex;
      align-items: center;
      gap: 18px;
      flex: none;
    }
    .entry-card__meta-item { font-size: 13px; gap: 5px; }
  }

  // ---------- grid 竖卡 ----------
  &--grid {
    flex-direction: column;

    .entry-card__cover {
      position: relative;
      height: 168px;
      flex-shrink: 0;
    }
    .entry-card__body {
      padding: $sp-3 $sp-4 $sp-4;
      display: flex;
      flex-direction: column;
      gap: $sp-2;
    }
    .entry-card__title {
      font-size: $fs-md;
      font-weight: 700;
      color: $color-ink-900;
      @include ellipsis-multi(2);
    }
    .entry-card__summary {
      font-size: $fs-sm;
      color: $color-ink-600;
      line-height: 1.7;
      @include ellipsis-multi(2);
    }
    .entry-card__meta {
      margin-top: auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: $sp-2;
    }
    .entry-card__loc {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      font-size: $fs-xs;
      color: $color-ink-500;
    }
    .entry-card__stats { display: inline-flex; gap: $sp-3; }
  }

  // ---------- strip 侧栏横卡 ----------
  &--strip {
    flex-direction: row;
    gap: $sp-3;
    padding: $sp-3;

    .entry-card__cover {
      position: relative;
      width: 108px;
      min-width: 108px;
      height: 84px;
      border-radius: $radius-base;
      overflow: hidden;
    }
    .entry-card__tag--solid { display: none; }
    .entry-card__body { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .entry-card__title {
      font-size: $fs-base;
      font-weight: 600;
      color: $color-ink-900;
      @include ellipsis-multi(2);
    }
    .entry-card__meta { display: flex; gap: $sp-3; }
    .entry-card__loc { display: none; }
    .entry-card__stats { display: inline-flex; gap: $sp-3; }
  }
}

// ---------- 首页条带卡移动档：封面 4:3 + 标签压角 + 作者数据同行 ----------
@include respond-to(tablet) {
  .entry-card--home {
    .entry-card__cover { aspect-ratio: 4 / 3; }
    .entry-card__tag--cover {
      display: inline-flex;
      position: absolute;
      right: 8px;
      bottom: 8px;
      padding: 2px 9px;
      border-radius: 8px;
      font-size: 11.5px;
      background: #fff;
      color: var(--cat, #{$color-primary-500});
      border: 1px solid currentColor;
    }
    .entry-card__tag--head { display: none; }
    .entry-card__title { font-size: 12.5px; }
    .entry-card__foot {
      margin-top: 7px;
      display: flex;
      align-items: center;
      gap: 3px;
    }
    .entry-card__author {
      margin-top: 0;
      flex: 1 1 auto;
      min-width: 0;
      font-size: 10px;
      gap: 3px;
    }
    .entry-card__avatar { width: 14px; height: 14px; font-size: 9px; box-shadow: none; }
    .entry-card__author-text { min-width: 18px; }
    .entry-card__meta {
      margin-top: 0;
      flex: none;
      gap: 3px;
    }
    .entry-card__meta-item { gap: 1px; font-size: 9.5px; }
    .entry-card__meta-item :deep(svg) { width: 10px; height: 10px; }
  }

  .entry-card--row {
    grid-template-columns: 96px minmax(0, 1fr);
    gap: 11px;
    padding: 11px;

    .entry-card__cover { min-height: 0; aspect-ratio: 1 / 1; }
    .entry-card__tag--solid { left: 7px; top: 7px; padding: 3px 9px; font-size: 10.5px; }
    .entry-card__body { padding: 0; }
    .entry-card__title-row { gap: 6px; }
    .entry-card__title { font-size: 14.5px; line-height: 1.35; }
    .entry-card__loc { padding-top: 2px; font-size: 10.5px; gap: 2px; }
    .entry-card__loc :deep(svg) { width: 12px; height: 12px; }
    .entry-card__desc { margin-top: 6px; font-size: 11.5px; line-height: 1.6; }
    .entry-card__meta { gap: 8px; padding-top: 8px; font-size: 11px; flex-wrap: wrap; }
    .entry-card__author { flex: 1 1 100%; min-width: 0; gap: 6px; }
    .entry-card__avatar { width: 22px; height: 22px; font-size: 10px; }
    .entry-card__author b { font-size: 11px; }
    .entry-card__author > span:not(.entry-card__avatar) { font-size: 10.5px; }
    .entry-card__stats { margin-left: auto; gap: 11px; }
    .entry-card__meta-item { font-size: 11px; }
    .entry-card__meta-item :deep(svg) { width: 14px; height: 14px; }
  }
}
</style>