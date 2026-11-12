<script setup lang="ts">
import { mainNav } from '@/router/nav'

const groups = [
  {
    title: '内容分类',
    links: [
      { label: '老家味道', path: '/entries?categoryKey=food' },
      { label: '街头巷尾', path: '/entries?categoryKey=street' },
      { label: '齐鲁乡音', path: '/entries?categoryKey=dialect' },
      { label: '信仰传说', path: '/entries?categoryKey=legend' },
    ],
  },
  {
    title: '参与共建',
    links: [
      { label: '条目投稿', path: '/submit' },
      { label: '素材认领', path: '/claims' },
      { label: '学生成果展', path: '/works' },
      { label: '教师策展', path: '/workspace' },
    ],
  },
  {
    title: '关于平台',
    links: [
      { label: '关于我们', path: '/about' },
      { label: '使用帮助', path: '/about#help' },
      { label: '内容规范', path: '/about#rules' },
      { label: '联系我们', path: '/about#contact' },
    ],
  },
]
</script>

<template>
  <footer class="app-footer">
    <div class="container app-footer__inner">
      <div class="app-footer__brand">
        <p class="app-footer__name brush-title">齐鲁拾遗</p>
        <p class="app-footer__slogan song-text">拾齐鲁乡野遗珍，续乡土文化薪火</p>
        <p class="app-footer__desc">
          面向中小学乡土文化教育的活态文化数字中枢，支持师生共创条目、地图探索与 AI 研学问答。
        </p>
      </div>

      <div v-for="group in groups" :key="group.title" class="app-footer__group">
        <h4>{{ group.title }}</h4>
        <RouterLink v-for="link in group.links" :key="link.label" :to="link.path">
          {{ link.label }}
        </RouterLink>
      </div>

      <div class="app-footer__group">
        <h4>快速导航</h4>
        <RouterLink v-for="item in mainNav.slice(1, 6)" :key="item.key" :to="item.path">
          {{ item.label }}
        </RouterLink>
      </div>
    </div>

    <div class="app-footer__bottom">
      <div class="container app-footer__bottom-inner">
        <span>© 2026 齐鲁拾遗 · 教学演示项目</span>
        <span class="app-footer__icp">本项目为本地演示环境，公网部署与备案信息二期补充</span>
      </div>
    </div>
  </footer>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.app-footer {
  margin-top: $sp-16;
  background: linear-gradient(180deg, $color-primary-900 0%, #16293a 100%);
  color: rgba(253, 251, 245, 0.78);

  &__inner {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr 1fr;
    gap: $sp-10;
    padding: $sp-12 0 $sp-10;
  }

  &__name {
    font-size: $fs-3xl;
    color: $color-paper-100;
  }
  &__slogan {
    margin: $sp-2 0 $sp-4;
    color: $color-ochre-300;
    font-size: $fs-md;
  }
  &__desc {
    font-size: $fs-sm;
    line-height: 1.9;
    max-width: 360px;
  }

  &__group {
    display: flex;
    flex-direction: column;
    gap: $sp-3;

    h4 {
      font-size: $fs-md;
      color: $color-paper-100;
      margin-bottom: $sp-2;
      letter-spacing: 0.08em;
    }
    a {
      font-size: $fs-sm;
      color: rgba(253, 251, 245, 0.65);
      transition: color $transition-base;

      &:hover {
        color: $color-ochre-300;
      }
    }
  }

  &__bottom {
    border-top: 1px solid rgba(253, 251, 245, 0.12);
    padding: $sp-5 0;
    font-size: $fs-xs;
    color: rgba(253, 251, 245, 0.5);
  }
  &__bottom-inner {
    @include flex-between;
    flex-wrap: wrap;
    gap: $sp-2;
  }

  @include respond-to(lg) {
    &__inner {
      grid-template-columns: 1fr 1fr;
      gap: $sp-8;
    }
  }
  @include respond-to(sm) {
    &__inner {
      grid-template-columns: 1fr;
      gap: $sp-6;
    }
  }
}
</style>
