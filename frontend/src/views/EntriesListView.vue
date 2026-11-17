<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import FilterDrawer from '@/components/layout/FilterDrawer.vue'
import { listEntries } from '@/api/entry'
import { getRegions } from '@/api/region'
import { categorySubtitles } from '@/constants/labels'
import { useEntryStore } from '@/stores/entry'
import type { EntryListParams, EntrySummary, Region } from '@/types'

const route = useRoute()
const router = useRouter()
const entryStore = useEntryStore()

const tab = ref('latest')
const tabItems: TabItem[] = [
  { key: 'latest', label: '最新发布' },
  { key: 'hot', label: '热门推荐' },
  { key: 'featured', label: '精选策展' },
  { key: 'continuation', label: '可续写' },
]

// ---- 查询条件（已应用）----
const keyword = ref('')
const categoryKey = ref('')
const adcode = ref('')
const tag = ref('')
// C5：首页专题 chip 跳入的 topicKey（taxonomy.Topic 键），与抽屉自由文本 tag 是两条独立筛选
const topicKey = ref('')

// ---- 抽屉草稿 ----
const drawerOpen = ref(false)
const draftAdcode = ref('')
const draftCategory = ref('')
const draftTag = ref('')
const cities = ref<Region[]>([])

// ---- 列表数据 ----
const items = ref<EntrySummary[]>([])
const total = ref(0)
const loading = ref(false)
const loadingMore = ref(false)
const page = ref(1)
const pageSize = 6
const hasMore = computed(() => items.value.length < total.value)

function buildParams(): EntryListParams {
  const params: EntryListParams = { page: page.value, pageSize }
  if (keyword.value.trim()) params.keyword = keyword.value.trim()
  if (categoryKey.value) params.categoryKey = categoryKey.value
  if (adcode.value) params.adcode = Number(adcode.value)
  if (tag.value.trim()) params.tag = tag.value.trim()
  if (topicKey.value) params.topicKey = topicKey.value
  if (tab.value === 'hot') params.order = 'hot'
  else if (tab.value === 'featured') params.status = 'featured'
  else if (tab.value === 'continuation') params.status = 'continuation'
  return params
}

async function reload() {
  loading.value = true
  page.value = 1
  try {
    const result = await listEntries(buildParams())
    items.value = result.items
    total.value = result.total
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  loadingMore.value = true
  page.value += 1
  try {
    const result = await listEntries(buildParams())
    items.value.push(...result.items)
  } finally {
    loadingMore.value = false
  }
}

function switchTab(key: string) {
  if (tab.value === key) return
  tab.value = key
  reload()
}

function pickCategory(key: string) {
  categoryKey.value = categoryKey.value === key ? '' : key
  // 路由 query 变化由 watch 统一触发 reload，避免重复请求
  router.replace({ query: { ...route.query, categoryKey: categoryKey.value || undefined } })
}

function doSearch() {
  router.replace({ query: { ...route.query, keyword: keyword.value || undefined } })
}

function openDrawer() {
  draftAdcode.value = adcode.value
  draftCategory.value = categoryKey.value
  draftTag.value = tag.value
  drawerOpen.value = true
}

function applyDrawer() {
  adcode.value = draftAdcode.value
  categoryKey.value = draftCategory.value
  tag.value = draftTag.value
  router.replace({
    query: {
      ...route.query,
      adcode: adcode.value || undefined,
      categoryKey: categoryKey.value || undefined,
      tag: tag.value || undefined,
    },
  })
}

function resetDrawer() {
  draftAdcode.value = ''
  draftCategory.value = ''
  draftTag.value = ''
  adcode.value = ''
  categoryKey.value = ''
  tag.value = ''
  topicKey.value = ''
  router.replace({
    query: {
      ...route.query,
      adcode: undefined,
      categoryKey: undefined,
      tag: undefined,
      topicKey: undefined,
    },
  })
}

// 首页分类卡/检索面板带 query 跳入时同步条件
function syncFromQuery() {
  const q = route.query
  keyword.value = (q.keyword as string) ?? ''
  categoryKey.value = (q.categoryKey as string) ?? ''
  adcode.value = (q.adcode as string) ?? ''
  tag.value = (q.tag as string) ?? ''
  topicKey.value = (q.topicKey as string) ?? ''
  if (q.status === 'featured') tab.value = 'featured'
  else if (q.status === 'continuation') tab.value = 'continuation'
}

watch(
  () => route.query,
  () => {
    syncFromQuery()
    reload()
  },
)

onMounted(async () => {
  syncFromQuery()
  const [, regionResp] = await Promise.all([reload(), getRegions()])
  cities.value = regionResp.filter((r) => r.adcode !== 370000)
  entryStore.fetchCategories()
})
</script>

<template>
  <div>
    <PageHero
      compact
      title="文化条目"
      subtitle="在齐鲁大地，遇见鲜活的文化 · 记录乡土记忆 · 留住文化根脉 · 共建数字家园"
    />

    <section class="container entries-page">
      <!-- 分类轨道 -->
      <div class="cat-rail">
        <button
          class="cat-rail__item card hover-lift"
          :class="{ 'is-active': !categoryKey }"
          @click="categoryKey && pickCategory(categoryKey)"
        >
          <CategoryCover category-key="innovation" height="84px" :show-glyph="false">
            <span class="cat-rail__glyph brush-title">全</span>
          </CategoryCover>
          <p class="cat-rail__label">全部条目</p>
          <p class="cat-rail__sub">七大分类</p>
        </button>
        <button
          v-for="cat in entryStore.categories"
          :key="cat.key"
          class="cat-rail__item card hover-lift"
          :class="{ 'is-active': categoryKey === cat.key }"
          @click="pickCategory(cat.key)"
        >
          <CategoryCover :category-key="cat.key" height="84px" :show-glyph="false">
            <span class="cat-rail__glyph brush-title">{{ cat.label.charAt(0) }}</span>
          </CategoryCover>
          <p class="cat-rail__label">{{ cat.label }}</p>
          <p class="cat-rail__sub">{{ categorySubtitles[cat.key]?.split('·').slice(0, 2).join('·') }}</p>
        </button>
      </div>

      <!-- 搜索 + 筛选 -->
      <div class="entries-toolbar">
        <InkInput
          v-model="keyword"
          type="search"
          placeholder="请输入关键词搜索…"
          class="entries-toolbar__search"
          @enter="doSearch"
        >
          <template #prefix><InkIcon name="search" :size="17" /></template>
        </InkInput>
        <InkButton variant="outline" size="lg" @click="openDrawer">
          <InkIcon name="filter" :size="17" /> 筛选条件 <InkIcon name="menu" :size="14" />
        </InkButton>
      </div>

      <!-- Tab + 总数 -->
      <div class="entries-tabs">
        <InkTabs :model-value="tab" :tabs="tabItems" @change="switchTab" />
        <p class="entries-tabs__total">共 <strong>{{ total }}</strong> 条文化条目</p>
      </div>

      <!-- 列表 -->
      <LoadingBlock v-if="loading" text="正在检索条目…" />
      <EmptyState
        v-else-if="!items.length"
        text="没有找到符合条件的文化条目"
        hint="换个关键词，或清除筛选条件再试试"
      >
        <template #action>
          <InkButton variant="outline" @click="resetDrawer">清除全部筛选</InkButton>
        </template>
      </EmptyState>

      <div v-else class="entries-list">
        <EntryCard v-for="entry in items" :key="entry.id" :entry="entry" variant="row" />
      </div>

      <div v-if="!loading && items.length" class="entries-more">
        <InkButton v-if="hasMore" variant="outline" block :disabled="loadingMore" @click="loadMore">
          <InkIcon name="refresh" :size="15" /> {{ loadingMore ? '加载中…' : '加载更多' }}
        </InkButton>
        <p v-else class="entries-more__end">—— 已经到底啦，共 {{ total }} 条 ——</p>
      </div>
    </section>

    <!-- 筛选抽屉 -->
    <FilterDrawer v-model="drawerOpen" title="筛选条件" @reset="resetDrawer" @apply="applyDrawer">
      <div class="drawer-group">
        <h4>按地市</h4>
        <select v-model="draftAdcode" class="drawer-select">
          <option value="">全部地市</option>
          <option v-for="c in cities" :key="c.adcode" :value="String(c.adcode)">{{ c.name }}</option>
        </select>
      </div>
      <div class="drawer-group">
        <h4>按分类</h4>
        <div class="drawer-chips">
          <button
            class="mini-chip"
            :class="{ 'is-active': !draftCategory }"
            @click="draftCategory = ''"
          >
            全部分类
          </button>
          <button
            v-for="cat in entryStore.categories"
            :key="cat.key"
            class="mini-chip"
            :class="{ 'is-active': draftCategory === cat.key }"
            @click="draftCategory = cat.key"
          >
            {{ cat.label }}
          </button>
        </div>
      </div>
      <div class="drawer-group">
        <h4>按专题标签</h4>
        <InkInput v-model="draftTag" placeholder="如：黄河文化、非遗、年俗" />
      </div>
    </FilterDrawer>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.entries-page {
  padding-bottom: $sp-12;
}

.cat-rail {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: $sp-3;
  margin-bottom: $sp-5;

  &__item {
    padding: 0;
    overflow: hidden;
    text-align: center;
    border: 1px solid transparent;

    &.is-active {
      border-color: $color-primary-400;
      box-shadow: $shadow-ink;
    }
  }

  &__glyph {
    font-size: 30px;
    color: rgba(255, 254, 251, 0.92);
  }

  &__label {
    padding: $sp-2 $sp-1 0;
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-ink-800;
  }

  &__sub {
    padding: 0 $sp-1 $sp-2;
    font-size: 11px;
    color: $color-ink-400;
    @include ellipsis;
  }
}

.entries-toolbar {
  display: flex;
  gap: $sp-3;
  margin-bottom: $sp-5;

  &__search {
    flex: 1;
  }
}

.entries-tabs {
  @include flex-between;
  gap: $sp-4;
  margin-bottom: $sp-5;

  &__total {
    flex-shrink: 0;
    font-size: $fs-sm;
    color: $color-ink-500;
    strong {
      color: $color-primary-700;
      font-size: $fs-md;
      font-family: $font-song;
    }
  }
}

.entries-list {
  display: flex;
  flex-direction: column;
  gap: $sp-4;
}

.entries-more {
  margin-top: $sp-8;
  max-width: 320px;
  margin-left: auto;
  margin-right: auto;

  &__end {
    text-align: center;
    font-size: $fs-sm;
    color: $color-ink-400;
  }
}

.drawer-group {
  margin-bottom: $sp-6;

  h4 {
    font-size: $fs-base;
    color: $color-ink-800;
    margin-bottom: $sp-3;
  }
}

.drawer-select {
  width: 100%;
  padding: 10px $sp-3;
  border: 1px solid $color-paper-300;
  border-radius: $radius-base;
  font-size: $fs-sm;
  color: $color-ink-700;
  background: $color-card;
  outline: none;
}

.drawer-chips {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-2;
}

.mini-chip {
  padding: 6px 14px;
  font-size: $fs-sm;
  border-radius: $radius-pill;
  color: $color-ink-600;
  background: $color-paper-100;
  border: 1px solid transparent;

  &.is-active {
    color: $color-primary-700;
    background: $color-primary-50;
    border-color: $color-primary-300;
  }
}

@include respond-to(lg) {
  .cat-rail {
    grid-template-columns: repeat(4, 1fr);
  }
}

@include respond-to(md) {
  .cat-rail {
    display: flex;
    overflow-x: auto;
    gap: $sp-3;
    padding-bottom: $sp-2;
    @include slim-scroll;

    .cat-rail__item {
      flex: 0 0 118px;
    }
  }
  .entries-toolbar {
    flex-direction: column;
  }
  .entries-tabs {
    align-items: flex-end;
    flex-direction: column;
  }
}
</style>
