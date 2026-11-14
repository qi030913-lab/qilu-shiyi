<script setup lang="ts">
// 文化条目卡：原型首页/列表/搜索复用；grid 竖卡，strip 横卡（侧栏相关条目）
import type { EntrySummary } from '@/types'
import CategoryCover from './CategoryCover.vue'
import InkIcon from './InkIcon.vue'
import { visualOf } from '@/utils/categoryVisual'
import { formatCount } from '@/utils/format'

withDefaults(
  defineProps<{
    entry: EntrySummary
    variant?: 'grid' | 'strip' | 'row' | 'home'
  }>(),
  { variant: 'grid' },
)
</script>

<template>
  <RouterLink :to="`/entries/${entry.id}`" class="entry-card card hover-lift" :class="`entry-card--${variant}`">
    <div class="entry-card__cover">
      <img v-if="entry.cover" :src="entry.cover" :alt="entry.title" class="entry-card__img" />
      <CategoryCover
        v-else
        :category-key="entry.categoryKey"
        :seed="entry.id"
        height="100%"
      />
      <span class="entry-card__cat" :class="`is-${visualOf(entry.categoryKey).tagType}`">
        {{ entry.categoryLabel }}
      </span>
    </div>
    <div class="entry-card__body">
      <div v-if="variant === 'row'" class="entry-card__row-head">
        <h3 class="entry-card__title">{{ entry.title }}</h3>
        <span class="entry-card__region entry-card__region--top">
          <InkIcon name="mapPin" :size="14" />
          山东省 {{ entry.regionName }}
        </span>
      </div>
      <h3 v-else class="entry-card__title">{{ entry.title }}</h3>
      <p v-if="variant !== 'strip' && variant !== 'home'" class="entry-card__summary">{{ entry.summary }}</p>
      <div v-if="variant === 'row' || variant === 'home'" class="entry-card__author">
        <span class="entry-card__avatar">{{ (entry.authorName ?? '拾').charAt(0) }}</span>
        <span class="entry-card__author-name">{{ entry.authorName ?? '齐鲁拾遗研学社' }}<template v-if="entry.school"> · {{ entry.school }}</template></span>
      </div>
      <div class="entry-card__meta">
        <span v-if="variant !== 'row' && variant !== 'home'" class="entry-card__region">
          <InkIcon name="mapPin" :size="13" />
          {{ entry.regionName }}
        </span>
        <span class="entry-card__nums">
          <span><InkIcon name="eye" :size="13" />{{ formatCount(entry.viewCount) }}</span>
          <span><InkIcon name="heart" :size="13" />{{ formatCount(entry.likeCount) }}</span>
          <span v-if="variant === 'row'"><InkIcon name="edit" :size="13" />{{ formatCount(entry.favoriteCount) }}</span>
        </span>
      </div>
    </div>
  </RouterLink>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.entry-card {
  overflow: hidden;
  padding: 0;
  display: flex;

  &--grid {
    flex-direction: column;
  }

  &--strip {
    flex-direction: row;
    gap: $sp-3;
    padding: $sp-3;

    .entry-card__cover {
      width: 108px;
      min-width: 108px;
      height: 84px;
      border-radius: $radius-base;
    }
    .entry-card__title {
      font-size: $fs-base;
      @include ellipsis-multi(2);
    }
  }

  // 首页六列条带：封面 + 标签 + 标题 + 作者 + 浏览点赞（无摘要/地区，对齐原型首页）
  &--home {
    flex-direction: column;

    .entry-card__cover {
      width: 100%;
      height: 132px;
    }
    .entry-card__body {
      padding: $sp-3;
      gap: $sp-2;
    }
    .entry-card__title {
      font-size: $fs-sm;
      line-height: 1.45;
      @include ellipsis-multi(2);
    }
    .entry-card__author {
      font-size: $fs-xs;
      color: $color-ink-500;
      @include ellipsis;
    }
    .entry-card__avatar {
      width: 22px;
      height: 22px;
      font-size: 11px;
    }
    .entry-card__meta {
      font-size: $fs-xs;
    }
  }

  // 列表页宽横卡：左封面右正文（原型 M3）
  &--row {
    flex-direction: row;
    gap: $sp-5;
    padding: $sp-4;

    .entry-card__cover {
      width: 224px;
      min-width: 224px;
      height: 158px;
      border-radius: $radius-base;
    }
    .entry-card__body {
      padding: $sp-2 $sp-2 $sp-2 0;
    }
    .entry-card__title {
      font-size: $fs-xl;
      @include ellipsis;
    }
    .entry-card__summary {
      display: -webkit-box;
    }
  }

  &__row-head {
    @include flex-between;
    gap: $sp-4;
  }

  &__region--top {
    flex-shrink: 0;
    font-size: $fs-sm;
    color: $color-primary-600;
  }

  &__author {
    display: flex;
    align-items: center;
    gap: $sp-2;
    font-size: $fs-sm;
    color: $color-ink-600;
  }

  &__author-name {
    min-width: 0;
    @include ellipsis;
  }

  &__avatar {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    @include flex-center;
    font-size: $fs-xs;
    color: #fff;
    background: linear-gradient(135deg, $color-primary-400, $color-primary-600);
  }

  &__cover {
    position: relative;
    height: 168px;
    flex-shrink: 0;
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__cat {
    position: absolute;
    right: $sp-2;
    bottom: $sp-2;
    padding: 2px 10px;
    border-radius: $radius-pill;
    font-size: $fs-xs;
    background: rgba(255, 254, 251, 0.92);
    box-shadow: $shadow-xs;

    &.is-primary { color: $color-primary-700; }
    &.is-jade { color: $color-jade-700; }
    &.is-cinnabar { color: $color-cinnabar-700; }
    &.is-ochre { color: $color-ochre-700; }
    &.is-neutral { color: $color-ink-600; }
  }

  &__body {
    padding: $sp-4;
    display: flex;
    flex-direction: column;
    gap: $sp-2;
    min-width: 0;
    flex: 1;
  }

  &__title {
    font-size: $fs-md;
    font-weight: 600;
    color: $color-ink-900;
    @include ellipsis-multi(2);
    line-height: 1.45;
  }

  &__summary {
    font-size: $fs-sm;
    color: $color-ink-500;
    line-height: 1.6;
    @include ellipsis-multi(2);
  }

  &__meta {
    margin-top: auto;
    @include flex-between;
    gap: $sp-2;
    font-size: $fs-xs;
    color: $color-ink-500;
  }

  &__region,
  &__nums span {
    @include flex-center;
    gap: 3px;
  }

  &__nums {
    display: flex;
    gap: $sp-3;
    flex-shrink: 0;
  }
}

@include respond-to(md) {
  .entry-card--row {
    gap: $sp-3;
    padding: $sp-3;

    .entry-card__cover {
      width: 128px;
      min-width: 128px;
      height: 118px;
    }
    .entry-card__title {
      font-size: $fs-md;
    }
    .entry-card__region--top {
      display: none;
    }
    .entry-card__author {
      font-size: $fs-xs;
    }
  }
}
</style>
