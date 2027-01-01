<script setup lang="ts">
// 学生成果卡：封面 + 类型角标 + 标题摘要 + 作者学校 + 数据行（对齐静态高保真版 works.css work-card）
// 点击整卡跳转作品详情页 /works/:id
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { Work } from '@/types'
import InkIcon from './InkIcon.vue'
import { workTypeLabels } from '@/constants/labels'
import { avatarTone } from '@/utils/avatar'

const router = useRouter()

defineProps<{ work: Work }>()

function openDetail(work: Work) {
  router.push(`/works/${work.id}`)
}

const typeIcon: Record<Work['workType'], string> = {
  image_text: 'doc',
  video: 'video',
  audio: 'audio',
  interactive: 'cube',
  ai: 'spark',
}

const typeTone: Record<Work['workType'], string> = {
  image_text: 'primary',
  video: 'cinnabar',
  audio: 'ochre',
  interactive: 'jade',
  ai: 'purple',
}

// 封面图渐显：渐变回落底在图片就位后淡入封面（ref 回调兜底缓存图不触发 load）
const coverReady = ref(false)
function onImgRef(el: unknown) {
  const img = el as HTMLImageElement | null
  if (img?.complete && img.naturalWidth > 0) coverReady.value = true
}
</script>

<template>
  <article class="work-card" role="link" :aria-label="`查看作品：${work.title}`" @click="openDetail(work)" @keydown.enter="openDetail(work)">
    <div class="work-card__cover" :class="`work-card__cover--${work.workType}`">
      <img
        v-if="work.cover"
        :ref="onImgRef"
        :src="work.cover"
        :alt="work.title"
        loading="lazy"
        :class="{ 'is-ready': coverReady }"
        @load="coverReady = true"
      />
      <InkIcon v-else :name="typeIcon[work.workType]" :size="34" />
      <span class="work-card__badge" :class="`work-card__badge--${typeTone[work.workType]}`">
        {{ workTypeLabels[work.workType] }}
      </span>
      <span v-if="work.featured" class="work-card__featured">
        <InkIcon name="star" :size="12" /> 精选
      </span>
    </div>
    <div class="work-card__body">
      <h3 class="work-card__title">{{ work.title }}</h3>
      <p class="work-card__desc">{{ work.summary }}</p>
      <div class="work-card__author">
        <span class="work-card__avatar" :style="{ background: avatarTone(work.authorName) }">
          {{ work.authorName.charAt(0) }}
        </span>
        <span class="work-card__who">
          <b>{{ work.authorName }}</b>
          <small>{{ work.school }}</small>
        </span>
      </div>
      <div class="work-card__stats">
        <span class="work-card__meta-item"><InkIcon name="heart" :size="14" />{{ work.likeCount }}</span>
        <span class="work-card__meta-item"><InkIcon name="clock" :size="14" />{{ work.createdAt.slice(0, 10) }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.work-card {
  background: rgba(253, 251, 245, 0.95);
  border: $border-light;
  border-radius: $radius-base;
  overflow: hidden;
  transition: transform $transition-base, box-shadow $transition-base;
  cursor: pointer;

  &:hover {
    transform: translateY(-3px);
    box-shadow: $shadow-base;
  }

  &__cover {
    position: relative;
    aspect-ratio: 1.75 / 1;
    @include flex-center;
    color: rgba(255, 254, 251, 0.9);
    isolation: isolate;

    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: opacity 0.35s ease;

      &.is-ready {
        opacity: 1;
      }
    }

    &--image_text { background: linear-gradient(135deg, #7daac8, #1f557a); }
    &--video { background: linear-gradient(135deg, #4d88ae, #163850); }
    &--audio { background: linear-gradient(135deg, #d9b177, #8f6733); }
    &--interactive { background: linear-gradient(135deg, #74c0b0, #255a50); }
    &--ai { background: linear-gradient(135deg, #4aa694, #1b3a35); }

    > svg {
      position: relative;
      z-index: 1;
    }
  }

  &__badge {
    position: absolute;
    right: 8px;
    top: 8px;
    z-index: 1;
    padding: 4px 11px;
    border-radius: 8px;
    font-size: 11.5px;
    font-weight: 700;
    color: #fff;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.2);
    white-space: nowrap;

    &--cinnabar { background: $color-cinnabar-500; }
    &--primary { background: $color-primary-500; }
    &--ochre { background: $color-ochre-500; }
    &--jade { background: $color-jade-500; }
    &--purple { background: #7a5ca8; }
  }

  &__featured {
    position: absolute;
    left: 8px;
    top: 8px;
    z-index: 1;
    @include flex-center;
    gap: 2px;
    padding: 3px 9px;
    border-radius: 8px;
    font-size: 11px;
    font-weight: 700;
    color: #fff;
    background: rgba(200, 64, 47, 0.92);
  }

  &__body {
    padding: 11px 12px 12px;
  }

  &__title {
    font-size: 14.5px;
    font-weight: 800;
    color: $color-primary-800;
    line-height: 1.45;
    min-height: 2.9em;
    @include ellipsis-multi(2);
  }

  &__desc {
    margin-top: 5px;
    font-size: 12px;
    line-height: 1.65;
    color: $color-ink-500;
    @include ellipsis-multi(2);
  }

  &__author {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    min-width: 0;
  }
  &__avatar {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 11px;
    font-weight: 700;
    color: #fff;
    flex: none;
    box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.6);
  }
  &__who {
    min-width: 0;
    flex: 1;

    b {
      display: block;
      font-size: 12.5px;
      color: $color-ink-800;
      white-space: nowrap;
    }
    small {
      display: block;
      font-size: 11px;
      color: $color-ink-400;
      line-height: 1.5;
      @include ellipsis;
    }
  }

  &__stats {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-top: 9px;
    padding-top: 9px;
    border-top: 1px solid rgba(28, 43, 51, 0.07);
    font-size: 11.5px;
    color: $color-ink-500;
  }
  &__meta-item {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
  }
}
</style>