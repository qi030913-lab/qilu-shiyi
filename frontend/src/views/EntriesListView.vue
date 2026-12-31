<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import EntryCardSkeleton from '@/components/common/EntryCardSkeleton.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import { listEntries } from '@/api/entry'
import { getRegionChildren, getRegions, getRegionTowns, type RegionTown } from '@/api/region'
import { categorySubtitles } from '@/constants/labels'
import { visualOf } from '@/utils/categoryVisual'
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

// 分类条纯展示数据：分类主色 + 副标首段（对齐 entries.css cat-pill，不改动筛选数据源）
const catPills = computed(() =>
  entryStore.categories.map((cat) => ({
    key: cat.key,
    label: cat.label,
    color: visualOf(cat.key).color,
    sub: categorySubtitles[cat.key]?.split('·')[0] ?? '',
  })),
)

// ---- 查询条件（已应用）----
const keyword = ref('')
const categoryKey = ref('')
// 行政区四级联动：省（数据域固定山东省）→ 市 → 区县 → 乡镇/村
const cityCode = ref('') // 市级 adcode（字符串，'' = 全部地市）
const districtCode = ref('') // 区县级 adcode（'' = 全部区县）
const town = ref('') // 乡镇/村 关键字（按条目原始地名 regionName 模糊匹配）
const tag = ref('')
// C5：首页专题 chip 跳入的 topicKey（taxonomy.Topic 键），与抽屉自由文本 tag 是两条独立筛选
const topicKey = ref('')

// ---- 抽屉草稿 ----
const drawerOpen = ref(false)
const draftProvince = ref('370000')
const draftCity = ref('')
const draftDistrict = ref('')
const draftTown = ref('')
const draftCategory = ref('')
const draftTag = ref('')
const provinces = ref<Region[]>([])
const cities = ref<Region[]>([])
const districts = ref<Region[]>([])
const districtsLoading = ref(false)
const draftTowns = ref<RegionTown[]>([])
const townsLoading = ref(false)

// ---- 列表数据 ----
const items = ref<EntrySummary[]>([])
const total = ref(0)
// 进页即首载（onMounted 必调 reload），初始即加载态，避免首屏闪空列表
const loading = ref(true)
const loadingMore = ref(false)
const page = ref(1)
const pageSize = 6
const hasMore = computed(() => items.value.length < total.value)

function buildParams(): EntryListParams {
  const params: EntryListParams = { page: page.value, pageSize }
  const effectiveAdcode = districtCode.value || cityCode.value
  if (keyword.value.trim()) params.keyword = keyword.value.trim()
  if (categoryKey.value) params.categoryKey = categoryKey.value
  if (effectiveAdcode) params.adcode = Number(effectiveAdcode)
  if (town.value.trim()) params.regionName = town.value.trim()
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
  draftProvince.value = '370000'
  draftCity.value = cityCode.value
  draftDistrict.value = districtCode.value
  draftTown.value = town.value
  draftCategory.value = categoryKey.value
  draftTag.value = tag.value
  if (draftCity.value) void loadDraftDistricts(draftCity.value)
  drawerOpen.value = true
}

// 区县下拉懒加载：选定地市后拉取下辖区县（后端 /regions/{adcode}/children）
async function loadDraftDistricts(cityAdcode: string) {
  if (!cityAdcode) {
    districts.value = []
    return
  }
  districtsLoading.value = true
  try {
    districts.value = await getRegionChildren(Number(cityAdcode))
  } finally {
    districtsLoading.value = false
  }
}

function onDraftProvinceChange() {
  draftCity.value = ''
  draftDistrict.value = ''
  draftTown.value = ''
  districts.value = []
}

function onDraftCityChange() {
  draftDistrict.value = ''
  void loadDraftDistricts(draftCity.value)
}

// 乡镇/村下拉选项：选定区县后按区内条目原始地名聚合拉取（词表导入后仅换后端数据源）
async function loadDraftTowns(districtAdcode: string) {
  if (!districtAdcode) {
    draftTowns.value = []
    return
  }
  townsLoading.value = true
  try {
    draftTowns.value = await getRegionTowns(Number(districtAdcode))
  } finally {
    townsLoading.value = false
  }
}

watch(draftDistrict, (val) => {
  draftTown.value = ''
  void loadDraftTowns(val)
})

const draftTownLabel = computed(() => {
  if (!draftDistrict.value) return '请先选区县'
  if (townsLoading.value) return '乡镇加载中…'
  return draftTowns.value.length ? '全部乡镇/村' : '暂无乡镇/村数据'
})

function applyDrawer() {
  cityCode.value = draftCity.value
  districtCode.value = draftDistrict.value
  town.value = draftTown.value.trim()
  categoryKey.value = draftCategory.value
  tag.value = draftTag.value
  const effectiveAdcode = districtCode.value || cityCode.value
  router.replace({
    query: {
      ...route.query,
      adcode: effectiveAdcode || undefined,
      regionName: town.value || undefined,
      categoryKey: categoryKey.value || undefined,
      tag: tag.value || undefined,
    },
  })
}

function resetDrawer() {
  draftProvince.value = '370000'
  draftCity.value = ''
  draftDistrict.value = ''
  draftTown.value = ''
  draftCategory.value = ''
  draftTag.value = ''
  districts.value = []
  draftTowns.value = []
  cityCode.value = ''
  districtCode.value = ''
  town.value = ''
  categoryKey.value = ''
  tag.value = ''
  topicKey.value = ''
  router.replace({
    query: {
      ...route.query,
      adcode: undefined,
      regionName: undefined,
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
  // adcode 兼容市/区县两粒度：区县码反推所属地市，便于回填级联草稿
  const qAdcode = (q.adcode as string) ?? ''
  if (qAdcode && Number(qAdcode) % 100 !== 0) {
    districtCode.value = qAdcode
    cityCode.value = `${qAdcode.slice(0, 4)}00`
  } else {
    districtCode.value = ''
    cityCode.value = qAdcode && qAdcode !== '370000' ? qAdcode : ''
  }
  town.value = (q.regionName as string) ?? ''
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
  provinces.value = regionResp.filter((r) => r.adcode === 370000)
  if (!provinces.value.length) {
    provinces.value = [{ adcode: 370000, name: '山东省', level: 'province', center: [118.31, 36.07] }]
  }
  cities.value = regionResp.filter((r) => r.adcode !== 370000)
  entryStore.fetchCategories()
})
</script>

<template>
  <div>
    <PageHero
      title="文化条目"
      subtitle="在齐鲁大地，遇见鲜活的文化"
      sub="记录乡土记忆 · 留住文化根脉 · 共建数字家园"
    />

    <section class="container entries-wrap">
      <!-- 七大分类 -->
      <nav class="cat-strip" aria-label="文化分类">
        <button
          v-for="cat in catPills"
          :key="cat.key"
          type="button"
          class="cat-pill"
          :class="{ 'is-active': categoryKey === cat.key }"
          @click="pickCategory(cat.key)"
        >
          <span class="cat-pill__cover">
            <CategoryCover :category-key="cat.key" height="100%" :show-glyph="false" />
          </span>
          <b :style="{ color: cat.color }">{{ cat.label }}</b>
          <small>{{ cat.sub }}</small>
        </button>
      </nav>

      <!-- 搜索 + 筛选 -->
      <div class="list-toolbar">
        <div class="list-search">
          <span class="list-search__ico"><InkIcon name="search" :size="19" /></span>
          <input
            v-model="keyword"
            type="search"
            placeholder="请输入关键词搜索…"
            aria-label="关键词搜索"
            @keyup.enter="doSearch"
          />
        </div>
        <button
          type="button"
          class="filter-btn"
          :class="{ 'is-on': drawerOpen }"
          :aria-expanded="drawerOpen"
          @click="drawerOpen ? (drawerOpen = false) : openDrawer()"
        >
          <InkIcon name="filter" :size="17" /> 筛选条件
          <i class="filter-btn__chev" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          </i>
        </button>
      </div>

      <!-- 展开式筛选面板（保留草稿→确定真实逻辑） -->
      <div v-if="drawerOpen" class="filter-panel">
        <div class="filter-panel__row">
          <b>文化分类</b>
          <div class="filter-chips">
            <button
              type="button"
              class="chip"
              :class="{ 'is-active': !draftCategory }"
              @click="draftCategory = ''"
            >
              全部
            </button>
            <button
              v-for="cat in entryStore.categories"
              :key="cat.key"
              type="button"
              class="chip"
              :class="{ 'is-active': draftCategory === cat.key }"
              @click="draftCategory = cat.key"
            >
              {{ cat.label }}
            </button>
          </div>
        </div>
        <div class="filter-panel__row">
          <b>所在地区</b>
          <div class="filter-chips filter-chips--field region-cascade">
            <select v-model="draftProvince" class="drawer-select" aria-label="省份" @change="onDraftProvinceChange">
              <option v-for="p in provinces" :key="p.adcode" :value="String(p.adcode)">{{ p.name }}</option>
            </select>
            <select v-model="draftCity" class="drawer-select" aria-label="地市" @change="onDraftCityChange">
              <option value="">全部地市</option>
              <option v-for="c in cities" :key="c.adcode" :value="String(c.adcode)">{{ c.name }}</option>
            </select>
            <select
              v-model="draftDistrict"
              class="drawer-select"
              :class="{ 'is-disabled': !draftCity }"
              :disabled="!draftCity"
              aria-label="区县"
            >
              <option value="">{{ draftCity ? '全部区县' : '请先选地市' }}</option>
              <option v-for="d in districts" :key="d.adcode" :value="String(d.adcode)">{{ d.name }}</option>
            </select>
            <select
              v-model="draftTown"
              class="drawer-select"
              :class="{ 'is-disabled': !draftDistrict }"
              :disabled="!draftDistrict"
              :title="draftDistrict ? '选项来自区内条目原始地名，输入新地名会随条目录入自动出现' : '需先选择区县'"
              aria-label="乡镇/村"
            >
              <option value="">{{ draftTownLabel }}</option>
              <option v-for="t in draftTowns" :key="t.name" :value="t.name">{{ t.name }}（{{ t.entryCount }}）</option>
            </select>
          </div>
        </div>
        <div class="filter-panel__row">
          <b>专题标签</b>
          <div class="filter-chips filter-chips--field">
            <InkInput v-model="draftTag" placeholder="如：黄河文化、非遗、年俗" />
          </div>
        </div>
        <div class="filter-panel__foot">
          <InkButton variant="outline" size="sm" @click="resetDrawer">重置</InkButton>
          <InkButton size="sm" @click="applyDrawer(); drawerOpen = false">确定</InkButton>
        </div>
      </div>

      <!-- Tab + 计数 -->
      <div class="list-tabs-head">
        <InkTabs :model-value="tab" :tabs="tabItems" @change="switchTab" />
        <span class="list-count">共 <b>{{ total }}</b> 条文化条目</span>
      </div>

      <!-- 条目大卡流：骨架与真实 row 大卡同构，条数 = pageSize -->
      <div v-if="loading" class="list-feed" aria-hidden="true">
        <EntryCardSkeleton v-for="i in pageSize" :key="`entry-skel-${i}`" variant="row" />
      </div>
      <EmptyState
        v-else-if="!items.length"
        text="没有找到符合条件的文化条目"
        hint="换个关键词，或清除筛选条件再试试"
      >
        <template #action>
          <InkButton variant="outline" @click="resetDrawer">清除全部筛选</InkButton>
        </template>
      </EmptyState>

      <div v-else class="list-feed ink-fade-in">
        <EntryCard v-for="entry in items" :key="entry.id" :entry="entry" variant="row" />
      </div>

      <div v-if="!loading && items.length" class="load-more-wrap">
        <button
          v-if="hasMore"
          type="button"
          class="load-more"
          :class="{ 'is-loading': loadingMore }"
          :disabled="loadingMore"
          @click="loadMore"
        >
          {{ loadingMore ? '加载中…' : '加载更多' }}
        </button>
        <p v-else class="load-more-end">—— 已经到底啦，共 {{ total }} 条 ——</p>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

/* ---------- 页面包裹（对齐 entries.css entries-wrap） ---------- */
.entries-wrap {
  max-width: 1080px;
  padding-top: 22px;
  padding-bottom: 24px;
}

/* ---------- 七大分类条 ---------- */
.cat-strip {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 22px;
}
.cat-pill {
  text-align: center;
  cursor: pointer;
  border-radius: $radius-base;
  padding: 8px 6px 10px;
  transition: background $transition-base, transform $transition-base;

  &:hover {
    background: $color-primary-50;
    transform: translateY(-2px);
  }
  &.is-active {
    background: $color-primary-50;
    box-shadow: inset 0 0 0 1.5px rgba(31, 85, 122, 0.25);
  }

  &__cover {
    display: block;
    width: 100%;
    aspect-ratio: 1 / 1;
    border-radius: $radius-base;
    overflow: hidden;
    box-shadow: $shadow-xs;
  }
  b {
    display: block;
    margin-top: 8px;
    font-size: 15px;
    font-weight: 800;
    white-space: nowrap;
  }
  small {
    display: block;
    margin-top: 2px;
    font-size: 11.5px;
    color: $color-ink-400;
    white-space: nowrap;
  }
}

/* ---------- 搜索 + 筛选 ---------- */
.list-toolbar {
  display: flex;
  gap: 14px;
  margin-bottom: 16px;
}
.list-search {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 50px;
  padding: 0 18px;
  background: $color-card;
  border: $border-light;
  border-radius: $radius-pill;
  box-shadow: $shadow-xs;
  transition: border-color $transition-base, box-shadow $transition-base;

  &:focus-within {
    border-color: $color-primary-400;
    box-shadow: $shadow-ink;
  }

  &__ico {
    flex: none;
    display: inline-flex;
    color: $color-primary-600;
    svg { width: 19px; height: 19px; }
  }
  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    font-size: 14.5px;
    color: $color-ink-800;
    font-family: inherit;
    &::placeholder { color: $color-ink-400; }
  }
}
.filter-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 50px;
  padding: 0 22px;
  border-radius: $radius-pill;
  background: $color-card;
  border: $border-light;
  color: $color-primary-700;
  font-size: 14.5px;
  font-weight: 700;
  box-shadow: $shadow-xs;
  transition: all $transition-base;

  &:hover {
    border-color: $color-primary-400;
    background: $color-primary-50;
  }
  &.is-on {
    background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
    color: #fff;
    border-color: transparent;
  }
  svg { width: 17px; height: 17px; }
  &__chev {
    display: inline-flex;
    svg { transition: transform $transition-base; }
  }
  &.is-on &__chev svg { transform: rotate(180deg); }
}

/* ---------- 展开式筛选面板 ---------- */
.filter-panel {
  background: $color-card;
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;
  padding: 18px 22px;
  margin-bottom: 18px;

  &__row {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    + .filter-panel__row { margin-top: 14px; }
    > b {
      flex: none;
      width: 64px;
      padding-top: 6px;
      font-size: 14px;
      color: $color-ink-700;
    }
  }
  &__foot {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 16px;
    padding-top: 14px;
    border-top: $border-light;
  }
}
.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;

  &--field {
    flex: 1 1 auto;
    min-width: 0;
    :deep(.ink-input) { width: 100%; }
  }
}
.chip {
  display: inline-flex;
  align-items: center;
  padding: 6px 14px;
  border-radius: $radius-pill;
  border: 1px solid rgba(31, 85, 122, 0.2);
  background: #fff;
  color: $color-ink-700;
  font-size: $fs-sm;
  cursor: pointer;
  transition: all $transition-base;

  &:hover {
    border-color: $color-primary-400;
    color: $color-primary-600;
  }
  &.is-active {
    background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
    border-color: transparent;
    color: #fff;
    box-shadow: 0 4px 12px rgba(31, 85, 122, 0.25);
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

  &:focus {
    border-color: $color-primary-400;
    box-shadow: 0 0 0 2px rgba(31, 85, 122, 0.12);
  }
  &.is-disabled,
  &:disabled {
    color: $color-ink-400;
    background: $color-paper-50;
    cursor: not-allowed;
  }
}

/* 所在地区四级联动：省 / 市 / 区县 / 乡镇村 */
.region-cascade {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}

/* ---------- Tab + 计数 ---------- */
.list-tabs-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  border-bottom: $border-light;
  margin-bottom: 20px;

  :deep(.ink-tabs) {
    flex: 1 1 auto;
    min-width: 0;
    gap: 4px;
    border-bottom: 0;
  }
  :deep(.ink-tabs__item) {
    padding: 12px 18px;
    font-size: 16.5px;
  }
}
.list-count {
  flex: none;
  padding-bottom: 12px;
  font-size: 13.5px;
  color: $color-ink-500;
  white-space: nowrap;
  b {
    color: $color-cinnabar-600;
    font-size: 16px;
  }
}

/* ---------- 条目大卡流 ---------- */
.list-feed {
  display: grid;
  gap: 16px;
}

/* ---------- 加载更多 ---------- */
.load-more-wrap {
  display: flex;
  justify-content: center;
  margin-top: 28px;
}
.load-more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-width: 220px;
  height: 46px;
  padding: 0 34px;
  border-radius: $radius-pill;
  background: $color-card;
  border: 1.5px solid rgba(31, 85, 122, 0.28);
  color: $color-primary-700;
  font-size: 14.5px;
  font-weight: 700;
  transition: all $transition-base;

  &:hover {
    background: $color-primary-50;
    border-color: $color-primary-400;
  }
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
}
.load-more-end {
  text-align: center;
  font-size: $fs-sm;
  color: $color-ink-400;
}

/* ---------- 响应式（对齐 entries.css 断点） ---------- */
@media (max-width: 1180px) {
  .entries-wrap { max-width: 880px; }
}

@media (max-width: 860px) {
  .entries-wrap { padding-top: 12px; }

  /* 分类横滑（负边距抵消全局 container 移动端 14px 内边距，实现出血横滑） */
  .cat-strip {
    display: flex;
    overflow-x: auto;
    gap: 10px;
    margin: 0 -14px 18px;
    padding: 2px 14px 8px;
    scroll-snap-type: x mandatory;
    &::-webkit-scrollbar { display: none; }
  }
  .cat-pill {
    flex: 0 0 78px;
    scroll-snap-align: start;
    padding: 0;
    b { font-size: 13px; margin-top: 6px; }
    small { font-size: 10px; }
  }

  /* 搜索筛选 */
  .list-toolbar { gap: 9px; }
  .list-search {
    height: 44px;
    padding: 0 14px;
    input { font-size: 13px; }
  }
  .filter-btn {
    height: 44px;
    padding: 0 15px;
    font-size: 13px;
    gap: 6px;
  }
  .filter-panel { padding: 14px; }
  .filter-panel__row {
    flex-direction: column;
    gap: 9px;
    > b { width: auto; padding-top: 0; }
  }
  .region-cascade {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  /* Tab 行：Tab 横滑 + 计数同行右侧 */
  .list-tabs-head {
    align-items: center;
    flex-wrap: nowrap;
    gap: 8px;
    margin-bottom: 14px;
    :deep(.ink-tabs) {
      overflow-x: auto;
      &::-webkit-scrollbar { display: none; }
    }
    :deep(.ink-tabs__item) {
      padding: 8px 10px;
      font-size: 14px;
    }
  }
  .list-count {
    padding-bottom: 0;
    font-size: 11px;
    b { font-size: 13.5px; }
  }
}
</style>