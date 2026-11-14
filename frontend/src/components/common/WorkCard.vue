<script setup lang="ts">
// 学生成果卡：类型角标 + 封面 + 作者学校 + 点赞
import type { Work } from '@/types'
import InkIcon from './InkIcon.vue'
import { workTypeLabels } from '@/constants/labels'

const typeIcon: Record<Work['workType'], string> = {
  image_text: 'doc',
  video: 'video',
  audio: 'audio',
  interactive: 'cube',
  ai: 'spark',
}

defineProps<{ work: Work }>()
</script>

<template>
  <article class="work-card card hover-lift">
    <div class="work-card__cover" :class="`work-card__cover--${work.workType}`">
      <InkIcon :name="typeIcon[work.workType]" :size="34" />
      <span class="work-card__type">{{ workTypeLabels[work.workType] }}</span>
      <span v-if="work.featured" class="work-card__featured">
        <InkIcon name="star" :size="12" /> 精选
      </span>
    </div>
    <div class="work-card__body">
      <h3 class="work-card__title">{{ work.title }}</h3>
      <p class="work-card__summary">{{ work.summary }}</p>
      <div class="work-card__footer">
        <span class="work-card__author">
          <span class="work-card__avatar">{{ work.authorName.charAt(0) }}</span>
          {{ work.authorName }} · {{ work.school }}
        </span>
      </div>
      <div class="work-card__nums">
        <span><InkIcon name="heart" :size="13" /> {{ work.likeCount }}</span>
        <span><InkIcon name="clock" :size="13" /> {{ work.createdAt.slice(0, 10) }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.work-card {
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;

  &__cover {
    position: relative;
    height: 150px;
    @include flex-center;
    color: rgba(255, 254, 251, 0.9);
    isolation: isolate;

    &--image_text { background: linear-gradient(135deg, #7daac8, #1f557a); }
    &--video { background: linear-gradient(135deg, #4d88ae, #163850); }
    &--audio { background: linear-gradient(135deg, #d9b177, #8f6733); }
    &--interactive { background: linear-gradient(135deg, #74c0b0, #255a50); }
    &--ai { background: linear-gradient(135deg, #4aa694, #1b3a35); }

    // 宣纸颗粒 + 墨晕暗角：纯渐变占位也有纸面质感与视觉焦点
    &::before,
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    &::before {
      @include paper-grain(0.16);
    }
    &::after {
      background: radial-gradient(120% 90% at 50% 30%, transparent 55%, rgba(16, 42, 61, 0.22) 100%);
    }
    // 图标与角标浮在纹理之上
    svg {
      position: relative;
      z-index: 1;
    }
  }

  &__type {
    position: absolute;
    left: $sp-3;
    bottom: $sp-2;
    z-index: 1;
    padding: 2px 10px;
    border-radius: $radius-pill;
    font-size: $fs-xs;
    background: rgba(255, 254, 251, 0.9);
    color: $color-ink-700;
  }

  &__featured {
    position: absolute;
    top: $sp-2;
    right: $sp-2;
    z-index: 1;
    @include flex-center;
    gap: 2px;
    padding: 2px 8px;
    border-radius: $radius-pill;
    font-size: $fs-xs;
    color: #fff;
    background: rgba(200, 64, 47, 0.92);
  }

  &__body {
    padding: $sp-4;
    display: flex;
    flex-direction: column;
    gap: $sp-2;
    flex: 1;
  }

  &__title {
    font-size: $fs-md;
    font-weight: 600;
    color: $color-ink-900;
    @include ellipsis-multi(1);
  }

  &__summary {
    font-size: $fs-sm;
    color: $color-ink-500;
    line-height: 1.6;
    @include ellipsis-multi(2);
  }

  &__footer {
    margin-top: auto;
  }

  &__author {
    @include ellipsis;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: $fs-xs;
    color: $color-ink-600;
  }

  &__avatar {
    flex-shrink: 0;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    @include flex-center;
    font-size: $fs-xs;
    color: #fff;
    background: linear-gradient(135deg, $color-primary-400, $color-primary-600);
  }

  &__nums {
    display: flex;
    gap: $sp-4;
    font-size: $fs-xs;
    color: $color-ink-400;
    span {
      @include flex-center;
      gap: 3px;
    }
  }
}
</style>
