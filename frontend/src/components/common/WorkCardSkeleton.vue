<script setup lang="ts">
// 学生成果卡骨架：逐块对齐 WorkCard 真实结构/尺寸
// （封面 1.75:1、标题两行 2.9em、摘要两行 12px×1.65、作者行 30px 头像、数据行 9px 分隔），
// 骨架期与数据到达后卡片高度一致，网格不跳动。
// 用法：在真实网格容器内 v-for 渲染，条数取真实 pageSize。
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
</script>

<template>
  <article class="work-card-skel" aria-hidden="true">
    <div class="work-card-skel__cover">
      <InkSkeleton width="100%" height="100%" radius="0" />
    </div>
    <div class="work-card-skel__body">
      <!-- 标题：14.5px × 1.45 行高 × 2 行（min-height 2.9em） -->
      <div class="work-card-skel__title">
        <InkSkeleton height="21px" width="86%" />
        <InkSkeleton height="21px" width="54%" />
      </div>
      <!-- 摘要：12px × 1.65 行高 × 2 行 -->
      <div class="work-card-skel__desc">
        <InkSkeleton height="20px" width="100%" />
        <InkSkeleton height="20px" width="62%" />
      </div>
      <!-- 作者行：30px 圆头像 + 名字/学校两行（20px + 16.5px） -->
      <div class="work-card-skel__author">
        <InkSkeleton width="30px" height="30px" radius="50%" />
        <span class="work-card-skel__who">
          <InkSkeleton height="20px" width="56%" />
          <InkSkeleton height="17px" width="78%" />
        </span>
      </div>
      <!-- 数据行：11.5px × 1.6 ≈ 18px，上 9px 外距 + 9px 内边距 + 分隔线 -->
      <div class="work-card-skel__stats">
        <InkSkeleton height="18px" width="32%" />
        <InkSkeleton height="18px" width="24%" />
      </div>
    </div>
  </article>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.work-card-skel {
  background: rgba(253, 251, 245, 0.95);
  border: $border-light;
  border-radius: $radius-base;
  overflow: hidden;

  &__cover {
    aspect-ratio: 1.75 / 1;
    overflow: hidden;
  }

  &__body {
    padding: 11px 12px 12px;
  }

  &__title,
  &__desc {
    display: flex;
    flex-direction: column;
  }

  &__desc {
    margin-top: 5px;
  }

  &__author {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    min-width: 0;
  }

  &__who {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__stats {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-top: 9px;
    padding-top: 9px;
    border-top: 1px solid rgba(28, 43, 51, 0.07);
  }
}
</style>
