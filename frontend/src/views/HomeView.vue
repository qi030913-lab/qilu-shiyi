<script setup lang="ts">
import { onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useEntryStore } from '@/stores/entry'
import { useCommonStore } from '@/stores/common'
import { getHealth } from '@/api/common'
import PageHero from '@/components/ink/PageHero.vue'
import SectionTitle from '@/components/ink/SectionTitle.vue'
import InkTag from '@/components/ink/InkTag.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import InkCard from '@/components/ink/InkCard.vue'

const entryStore = useEntryStore()
const common = useCommonStore()
const { list, categories, loading } = storeToRefs(entryStore)

onMounted(async () => {
  await Promise.all([
    entryStore.fetchCategories(),
    entryStore.fetchList({ page: 1, pageSize: 6, order: 'hot' }),
  ])
})

async function checkHealth() {
  try {
    const health = await getHealth()
    common.showToast(`接口连通：${health.service}`, 'success')
  } catch {
    common.showToast('接口异常，请检查 mock 开关与后端服务', 'error')
  }
}
</script>

<template>
  <div>
    <PageHero
      title="齐鲁拾遗"
      subtitle="拾齐鲁乡野遗珍，续乡土文化薪火 · 齐鲁乡土活态文化数字中枢"
    >
      <RouterLink to="/map"><button class="hero-btn hero-btn--primary">探索水墨地图</button></RouterLink>
      <RouterLink to="/entries"><button class="hero-btn">浏览文化条目</button></RouterLink>
      <button class="hero-btn hero-btn--ghost" @click="checkHealth">检测数据通道</button>
    </PageHero>

    <section class="container home-section">
      <SectionTitle title="七大文化分类" more-text="全部条目" to="/entries" />
      <div class="cat-grid">
        <RouterLink
          v-for="cat in categories"
          :key="cat.key"
          :to="`/entries?categoryKey=${cat.key}`"
          class="cat-chip card hover-lift"
        >
          <span class="cat-chip__label">{{ cat.label }}</span>
          <span class="cat-chip__count">{{ cat.count }} 条</span>
        </RouterLink>
      </div>
    </section>

    <section class="container home-section">
      <SectionTitle title="热门条目" more-text="查看更多" to="/entries" />
      <div v-if="loading" class="entry-grid">
        <InkCard v-for="n in 6" :key="n" class="entry-card">
          <InkSkeleton height="160px" />
          <InkSkeleton height="18px" width="60%" style="margin-top: 12px" />
          <InkSkeleton height="13px" width="90%" />
        </InkCard>
      </div>
      <div v-else class="entry-grid">
        <RouterLink
          v-for="entry in list.items"
          :key="entry.id"
          :to="`/entries/${entry.id}`"
          class="entry-card card hover-lift"
        >
          <div class="entry-card__cover">
            <span class="entry-card__region">{{ entry.regionName }}</span>
          </div>
          <div class="entry-card__body">
            <h3>{{ entry.title }}</h3>
            <p class="entry-card__summary">{{ entry.summary }}</p>
            <div class="entry-card__tags">
              <InkTag size="sm" type="jade">{{ entry.categoryLabel }}</InkTag>
              <InkTag v-for="tag in entry.tags.slice(0, 2)" :key="tag" size="sm" type="neutral">{{ tag }}</InkTag>
            </div>
            <p class="entry-card__meta">浏览 {{ entry.viewCount }} · 收藏 {{ entry.favoriteCount }}</p>
          </div>
        </RouterLink>
      </div>
    </section>

    <section class="container home-section home-progress">
      <RouterLink to="/styleguide" class="card hover-lift home-progress__link">
        <h3>设计系统 StyleGuide →</h3>
        <p>色板、字体、Ink 组件与数据通道验收页（阶段 1 交付物）</p>
      </RouterLink>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.hero-btn {
  padding: 10px 26px;
  border-radius: $radius-pill;
  font-size: $fs-md;
  background: $color-card;
  color: $color-primary-700;
  border: 1px solid $color-primary-300;
  transition: all $transition-base;

  &:hover {
    transform: translateY(-2px);
    box-shadow: $shadow-ink;
  }
  &--primary {
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
    color: #fff;
    border-color: transparent;
  }
  &--ghost {
    border-style: dashed;
  }
}

.home-section {
  padding-top: $sp-10;
}

.cat-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: $sp-4;
  margin-top: $sp-5;

  @include respond-to(lg) {
    grid-template-columns: repeat(4, 1fr);
  }
  @include respond-to(sm) {
    grid-template-columns: repeat(2, 1fr);
  }
}

.cat-chip {
  padding: $sp-5 $sp-3;
  text-align: center;

  &__label {
    display: block;
    font-weight: 600;
    color: $color-ink-800;
    margin-bottom: $sp-1;
  }
  &__count {
    font-size: $fs-xs;
    color: $color-ink-500;
  }
}

.entry-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $sp-6;
  margin-top: $sp-5;

  @include respond-to(lg) {
    grid-template-columns: repeat(2, 1fr);
  }
  @include respond-to(sm) {
    grid-template-columns: 1fr;
  }
}

.entry-card {
  overflow: hidden;
  padding: 0;

  &__cover {
    position: relative;
    height: 160px;
    background: linear-gradient(135deg, $color-primary-100, $color-jade-100);
  }
  &__region {
    position: absolute;
    top: $sp-3;
    left: $sp-3;
    padding: 3px 10px;
    border-radius: $radius-pill;
    font-size: $fs-xs;
    background: rgba(255, 254, 251, 0.9);
    color: $color-primary-700;
  }
  &__body {
    padding: $sp-5;
  }
  h3 {
    font-size: $fs-lg;
    color: $color-ink-900;
    margin-bottom: $sp-2;
  }
  &__summary {
    @include ellipsis-multi(2);
    font-size: $fs-sm;
    color: $color-ink-600;
    line-height: 1.7;
    min-height: 46px;
  }
  &__tags {
    display: flex;
    gap: $sp-2;
    flex-wrap: wrap;
    margin: $sp-3 0;
  }
  &__meta {
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

.home-progress {
  padding-bottom: $sp-12;

  &__link {
    display: block;
    padding: $sp-6;
    h3 {
      color: $color-primary-700;
      margin-bottom: $sp-2;
    }
  }
}
</style>
