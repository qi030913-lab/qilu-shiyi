<script setup lang="ts">
// 作品详情页（公开）：/works/:id。封面图集 + 作品信息 + 正文 + 浏览计数（后端 GET 自增）。
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { getWork } from '@/api/work'
import { workTypeLabels } from '@/constants/labels'
import type { WorkDetail } from '@/types'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import { avatarTone } from '@/utils/avatar'

const route = useRoute()
const router = useRouter()

const work = ref<WorkDetail | null>(null)
const loading = ref(true)
const notFound = ref(false)
const activeMedia = ref(0)

const typeIcon: Record<WorkDetail['workType'], string> = {
  image_text: 'doc',
  video: 'video',
  audio: 'audio',
  interactive: 'cube',
  ai: 'spark',
}

const gallery = computed(() => {
  if (!work.value) return []
  if (work.value.media.length) return work.value.media
  return work.value.cover ? [work.value.cover] : []
})

const paragraphs = computed(() =>
  (work.value?.content ?? '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean),
)

const dateOf = computed(() => work.value?.createdAt?.slice(0, 10) ?? '')

async function load() {
  loading.value = true
  try {
    work.value = await getWork(route.params.id as string)
  } catch {
    notFound.value = true
  } finally {
    loading.value = false
  }
}

function goBack() {
  router.push('/works')
}

onMounted(load)
</script>

<template>
  <div class="work-detail">
    <section class="container work-detail__inner">
      <!-- 顶部返回 -->
      <nav class="work-detail__topbar" aria-label="面包屑">
        <InkButton variant="ghost" size="sm" @click="goBack">
          <InkIcon name="arrowLeft" :size="15" /> 返回学生成果
        </InkButton>
      </nav>

      <InkSkeleton v-if="loading" height="420px" width="100%" radius="14px" />

      <EmptyState
        v-else-if="notFound || !work"
        text="作品不存在或未公开"
        hint="它可能正在等待教师审核，或已被作者删除"
      >
        <template #action>
          <InkButton @click="goBack"><InkIcon name="arrowLeft" :size="16" /> 回学生成果页</InkButton>
        </template>
      </EmptyState>

      <template v-else>
        <!-- 图集：主图 + 缩略图；无图回退类型色块 -->
        <div class="work-detail__media">
          <div class="work-detail__stage" :class="`work-detail__stage--${work.workType}`">
            <img
              v-if="gallery[activeMedia]"
              :src="gallery[activeMedia]"
              :alt="work.title"
              class="work-detail__img"
            />
            <InkIcon v-else :name="typeIcon[work.workType]" :size="72" />
            <span v-if="work.featured" class="work-detail__featured"><InkIcon name="star" :size="13" /> 精选</span>
          </div>
          <div v-if="gallery.length > 1" class="work-detail__thumbs" role="tablist" aria-label="作品图集">
            <button
              v-for="(m, i) in gallery"
              :key="m"
              type="button"
              class="work-detail__thumb"
              :class="{ 'is-active': i === activeMedia }"
              :aria-label="`查看第 ${i + 1} 张图`"
              @click="activeMedia = i"
            >
              <img :src="m" :alt="`${work.title} 图 ${i + 1}`" loading="lazy" />
            </button>
          </div>
        </div>

        <!-- 信息区 -->
        <div class="work-detail__body">
          <div class="work-detail__tags">
            <span class="work-detail__tag">{{ workTypeLabels[work.workType] }}</span>
            <span v-if="work.sourceCourse" class="work-detail__tag work-detail__tag--soft">
              来源课程：{{ work.sourceCourse }}
            </span>
          </div>

          <h1 class="work-detail__title">{{ work.title }}</h1>
          <p v-if="work.summary" class="work-detail__summary">{{ work.summary }}</p>

          <!-- 沉淀标识：教师已把作品收录为文化条目并正式上线（entryTitle 仅在条目已发布时返回） -->
          <RouterLink
            v-if="work.entryTitle"
            :to="`/entries/${work.entryId}`"
            class="work-detail__entry-link"
          >
            <InkIcon name="seal" :size="16" />
            <span>
              该作品已被教师收录为文化条目<template v-if="work.entryTitle">《{{ work.entryTitle }}》</template>，点击查看条目详情
            </span>
            <InkIcon name="arrowRight" :size="14" />
          </RouterLink>

          <div class="work-detail__meta">
            <span class="work-detail__author">
              <span class="work-detail__avatar" :style="{ background: avatarTone(work.authorName) }">
                {{ work.authorName.charAt(0) }}
              </span>
              <span class="work-detail__who">
                <b>{{ work.authorName }}</b>
                <small>{{ work.school }}<template v-if="work.className"> · {{ work.className }}</template></small>
              </span>
            </span>
            <span class="work-detail__stat"><InkIcon name="heart" :size="15" /> {{ work.likeCount }} 赞</span>
            <span class="work-detail__stat"><InkIcon name="eye" :size="15" /> {{ work.viewCount }} 浏览</span>
            <span class="work-detail__stat"><InkIcon name="clock" :size="15" /> {{ dateOf }}</span>
          </div>

          <!-- 正文 -->
          <article v-if="paragraphs.length" class="work-detail__content" aria-label="作品正文">
            <h2 class="work-detail__section"><InkIcon name="doc" :size="17" /> 作品内容</h2>
            <p v-for="(p, i) in paragraphs" :key="i">{{ p }}</p>
          </article>
          <EmptyState
            v-else
            text="这篇作品没有填写正文"
            hint="作者只上传了简介，图文内容可期待作者后续补充"
          />
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.work-detail {
  padding: $sp-5 0 $sp-8;

  &__inner {
    max-width: 860px;
  }

  &__topbar {
    margin-bottom: $sp-4;
  }

  &__media {
    margin-bottom: $sp-5;
  }

  &__stage {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 420px;
    border-radius: 14px;
    overflow: hidden;
    color: rgba(255, 255, 255, 0.85);
    background: linear-gradient(135deg, rgba(31, 85, 122, 0.85), rgba(58, 125, 89, 0.75));

    &--video { background: linear-gradient(135deg, #a4443a, #c97a5c); }
    &--audio { background: linear-gradient(135deg, #a8772f, #cfa14e); }
    &--interactive { background: linear-gradient(135deg, #3a7d59, #5aa07a); }
    &--ai { background: linear-gradient(135deg, #6b5aa0, #8f7fc0); }
  }

  &__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &__featured {
    position: absolute;
    top: $sp-3;
    left: $sp-3;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 12px;
    border-radius: $radius-pill;
    background: rgba(176, 141, 61, 0.92);
    color: #fff;
    font-size: 12.5px;
    font-weight: 600;
  }

  &__thumbs {
    display: flex;
    gap: $sp-2;
    margin-top: $sp-3;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  &__thumb {
    flex: none;
    width: 88px;
    height: 64px;
    padding: 0;
    border: 2px solid transparent;
    border-radius: 8px;
    overflow: hidden;
    cursor: pointer;
    opacity: 0.7;
    transition: opacity $transition-base, border-color $transition-base;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    &.is-active {
      border-color: $color-primary-600;
      opacity: 1;
    }
  }

  &__tags {
    display: flex;
    gap: $sp-2;
    flex-wrap: wrap;
    margin-bottom: $sp-3;
  }

  &__tag {
    padding: 3px 12px;
    border-radius: $radius-pill;
    background: rgba(31, 85, 122, 0.1);
    color: $color-primary-700;
    font-size: 12.5px;
    font-weight: 600;

    &--soft {
      background: rgba(176, 141, 61, 0.12);
      color: #8a6d2b;
    }
  }

  &__title {
    margin: 0;
    font-size: 28px;
    font-weight: 700;
    line-height: 1.35;
    color: $color-ink-900;
  }

  &__summary {
    margin: $sp-3 0 0;
    font-size: 15px;
    line-height: 1.7;
    color: $color-ink-600;
  }

  &__entry-link {
    display: flex;
    align-items: center;
    gap: $sp-2;
    margin-top: $sp-4;
    padding: $sp-3 $sp-4;
    border-radius: 10px;
    background: rgba(58, 125, 89, 0.1);
    border: 1px solid rgba(58, 125, 89, 0.3);
    color: #2f6d4f;
    font-size: 13.5px;
    font-weight: 600;
    text-decoration: none;
    transition: background $transition-base;

    &:hover {
      background: rgba(58, 125, 89, 0.16);
    }

    > :last-child {
      margin-left: auto;
    }
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: $sp-4;
    flex-wrap: wrap;
    margin-top: $sp-4;
    padding: $sp-3 $sp-4;
    background: rgba(253, 251, 245, 0.95);
    border: $border-light;
    border-radius: 12px;
  }

  &__author {
    display: inline-flex;
    align-items: center;
    gap: $sp-2;
  }

  &__avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    color: #fff;
    font-size: 15px;
    font-weight: 600;
  }

  &__who {
    display: flex;
    flex-direction: column;

    b { font-size: 14px; color: $color-ink-900; }
    small { font-size: 12px; color: $color-ink-500; }
  }

  &__stat {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 13.5px;
    color: $color-ink-600;
  }

  &__content {
    margin-top: $sp-5;
    padding: $sp-5;
    background: rgba(253, 251, 245, 0.95);
    border: $border-light;
    border-radius: 14px;

    p {
      margin: 0 0 $sp-3;
      font-size: 15px;
      line-height: 1.85;
      color: $color-ink-800;
      white-space: pre-wrap;

      &:last-child { margin-bottom: 0; }
    }
  }

  &__section {
    display: flex;
    align-items: center;
    gap: $sp-2;
    margin: 0 0 $sp-3;
    font-size: 17px;
    font-weight: 700;
    color: $color-ink-900;
  }
}

@include respond-to(phone) {
  .work-detail__stage {
    height: 240px;
  }

  .work-detail__title {
    font-size: 22px;
  }
}
</style>
