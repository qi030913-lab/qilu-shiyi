<script setup lang="ts">
// 文化条目卡骨架：与 EntryCard 的 row（列表页大卡）/ home（首页条带卡）
// 两种变体逐块对齐真实结构/尺寸，骨架期与数据到达后高度一致。
// 用法：在真实列表容器内 v-for 渲染，条数取真实 pageSize。
import InkSkeleton from '@/components/ink/InkSkeleton.vue'

withDefaults(defineProps<{ variant?: 'row' | 'home' }>(), { variant: 'row' })
</script>

<template>
  <!-- 列表页大卡：264px 封面（min-height 178px）+ 标题行 21px×1.4 + 摘要 14px×1.85×2 行 + 作者/数据行 -->
  <div v-if="variant === 'row'" class="entry-skel entry-skel--row" aria-hidden="true">
    <div class="entry-skel__cover">
      <InkSkeleton width="100%" height="100%" radius="0" />
    </div>
    <div class="entry-skel__body">
      <div class="entry-skel__title-row">
        <InkSkeleton height="29px" width="52%" />
        <InkSkeleton height="21px" width="22%" class="entry-skel__loc" />
      </div>
      <div class="entry-skel__desc">
        <InkSkeleton height="26px" width="96%" />
        <InkSkeleton height="26px" width="70%" />
      </div>
      <div class="entry-skel__meta">
        <span class="entry-skel__author">
          <InkSkeleton width="30px" height="30px" radius="50%" />
          <InkSkeleton height="21px" width="96px" />
        </span>
        <span class="entry-skel__stats">
          <InkSkeleton height="21px" width="52px" />
          <InkSkeleton height="21px" width="52px" />
          <InkSkeleton height="21px" width="52px" />
        </span>
      </div>
    </div>
  </div>

  <!-- 首页条带卡：3:1 扁封面 + 标题行 14px×1.45 + 作者行 26px 头像 + 右对齐数据行 -->
  <div v-else class="entry-skel entry-skel--home" aria-hidden="true">
    <div class="entry-skel__cover entry-skel__cover--home">
      <InkSkeleton width="100%" height="100%" radius="0" />
    </div>
    <InkSkeleton class="entry-skel__home-title" height="20px" width="72%" />
    <div class="entry-skel__home-author">
      <InkSkeleton width="26px" height="26px" radius="50%" />
      <InkSkeleton height="19px" width="58%" />
    </div>
    <div class="entry-skel__home-meta">
      <InkSkeleton height="18px" width="46px" />
      <InkSkeleton height="18px" width="46px" />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

// ---------- row 列表大卡 ----------
.entry-skel--row {
  display: grid;
  grid-template-columns: 264px 1fr;
  gap: 20px;
  background: rgba(255, 254, 251, 0.94);
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-xs;
  padding: 16px;

  .entry-skel__cover {
    min-height: 178px;
    overflow: hidden;
    border-radius: $radius-base;
  }

  .entry-skel__body {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 4px 6px 4px 0;
  }

  .entry-skel__title-row {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }

  .entry-skel__loc {
    margin-left: auto;
    flex: none;
  }

  .entry-skel__desc {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
  }

  .entry-skel__meta {
    margin-top: auto;
    padding-top: 14px;
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .entry-skel__author {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .entry-skel__stats {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 18px;
  }
}

// ---------- home 首页条带卡 ----------
.entry-skel--home {
  .entry-skel__cover--home {
    aspect-ratio: 3 / 1;
    border-radius: $radius-base;
    overflow: hidden;
  }

  .entry-skel__home-title {
    margin-top: 10px;
    display: block;
  }

  .entry-skel__home-author {
    margin-top: 7px;
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }

  .entry-skel__home-meta {
    margin-top: 7px;
    display: flex;
    justify-content: flex-end;
    gap: 14px;
  }
}

// 移动端对齐 EntryCard 的 860px 档：row 收窄为 96px 方封面
@media (max-width: 860px) {
  .entry-skel--row {
    grid-template-columns: 96px minmax(0, 1fr);
    gap: 11px;
    padding: 11px;

    .entry-skel__cover { min-height: 0; aspect-ratio: 1 / 1; }
    .entry-skel__body { padding: 0; }
    .entry-skel__desc { margin-top: 6px; }
    .entry-skel__desc :deep(.ink-skeleton) { height: 18px !important; }
    .entry-skel__title-row :deep(.ink-skeleton) { height: 20px !important; }
    .entry-skel__meta { padding-top: 8px; }
    .entry-skel__author :deep(.ink-skeleton) { height: 17px !important; }
    .entry-skel__author :deep(.ink-skeleton:first-child) { width: 22px !important; height: 22px !important; }
    .entry-skel__stats { gap: 11px; }
    .entry-skel__stats :deep(.ink-skeleton) { height: 17px !important; width: 40px !important; }
  }

  .entry-skel--home {
    .entry-skel__cover--home { aspect-ratio: 4 / 3; }
    .entry-skel__home-title { margin-top: 7px; }
    .entry-skel__home-title :deep(.ink-skeleton) { height: 18px !important; }
    .entry-skel__home-author { margin-top: 7px; gap: 3px; }
    .entry-skel__home-author :deep(.ink-skeleton:first-child) { width: 14px !important; height: 14px !important; }
    .entry-skel__home-author :deep(.ink-skeleton:last-child) { height: 14px !important; }
    .entry-skel__home-meta { margin-top: 7px; gap: 3px; }
    .entry-skel__home-meta :deep(.ink-skeleton) { height: 14px !important; width: 34px !important; }
  }
}
</style>
