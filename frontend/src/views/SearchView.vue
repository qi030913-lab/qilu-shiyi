<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import EntryCardSkeleton from '@/components/common/EntryCardSkeleton.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import { listEntries } from '@/api/entry'
import type { EntrySummary } from '@/types'

const route = useRoute()
const router = useRouter()

const keyword = ref((route.query.q as string) ?? '')
const items = ref<EntrySummary[]>([])
const total = ref(0)
const loading = ref(false)
const searched = ref(false)

const hotKeywords = ['风筝', '年画', '油旋', '祭孔', '石敢当', '方言', '庙会', '陶瓷']

async function doSearch(kw?: string) {
  const word = (kw ?? keyword.value).trim()
  keyword.value = word
  if (!word) return
  router.replace({ query: { q: word } })
  loading.value = true
  try {
    const page = await listEntries({ keyword: word, page: 1, pageSize: 12 })
    items.value = page.items
    total.value = page.total
  } finally {
    loading.value = false
    searched.value = true
  }
}

watch(
  () => route.query.q,
  (q) => {
    if (q && q !== keyword.value) doSearch(String(q))
  },
)

if (keyword.value) doSearch()
</script>

<template>
  <div>
    <PageHero compact title="搜索" subtitle="拾齐鲁乡野遗珍，一搜即达" />

    <section class="container search-page">
      <div class="search-bar">
        <InkInput v-model="keyword" type="search" placeholder="搜索条目、标签、地区…" @enter="doSearch()">
          <template #prefix><InkIcon name="search" :size="17" /></template>
        </InkInput>
        <InkButton size="lg" @click="doSearch()"><InkIcon name="search" :size="16" /> 搜索</InkButton>
      </div>

      <div class="search-hot">
        <span>热门搜索：</span>
        <button v-for="kw in hotKeywords" :key="kw" class="hot-chip" @click="doSearch(kw)">{{ kw }}</button>
      </div>

      <!-- 搜索结果骨架：与真实 row 大卡同构，条数 = 请求 pageSize(12) -->
      <div v-if="loading" class="search-list" aria-hidden="true">
        <EntryCardSkeleton v-for="i in 12" :key="`search-skel-${i}`" variant="row" />
      </div>

      <template v-else>
        <div v-if="searched" class="search-result-head">
          <h2>
            “<em>{{ keyword }}</em>” 的搜索结果
          </h2>
          <p>共找到 <strong>{{ total }}</strong> 条文化条目</p>
        </div>

        <EmptyState
          v-if="searched && !items.length"
          text="没有找到相关条目"
          hint="试试更短的关键词，或从热门搜索开始"
        />

        <div v-if="items.length" class="search-list ink-fade-in">
          <EntryCard v-for="entry in items" :key="entry.id" :entry="entry" variant="row" />
        </div>

        <EmptyState v-else-if="!searched" text="输入关键词开始搜索" hint="例如：潍坊风筝、济南油旋、泰山石敢当" />
      </template>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.search-page {
  padding-bottom: $sp-12;
}

.search-bar {
  display: flex;
  gap: $sp-3;
  margin-bottom: $sp-4;
}

.search-hot {
  display: flex;
  align-items: center;
  gap: $sp-2;
  flex-wrap: wrap;
  margin-bottom: $sp-6;
  font-size: $fs-sm;
  color: $color-ink-500;
}

.hot-chip {
  padding: 4px 14px;
  border-radius: $radius-pill;
  font-size: $fs-sm;
  color: $color-primary-700;
  background: $color-primary-50;
  transition: background $transition-base;

  &:hover {
    background: $color-primary-100;
  }
}

.search-result-head {
  @include flex-between;
  margin-bottom: $sp-5;

  h2 {
    font-size: $fs-lg;
    color: $color-ink-900;
    em {
      font-style: normal;
      color: $color-cinnabar-600;
    }
  }
  p {
    font-size: $fs-sm;
    color: $color-ink-500;
    strong {
      color: $color-primary-700;
    }
  }
}

.search-list {
  display: flex;
  flex-direction: column;
  gap: $sp-4;
}

@include respond-to(md) {
  .search-bar {
    flex-direction: column;
  }
  .search-result-head {
    flex-direction: column;
    align-items: flex-start;
    gap: $sp-1;
  }
}
</style>
