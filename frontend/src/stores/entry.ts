import { ref } from 'vue'
import { defineStore } from 'pinia'
import * as entryApi from '@/api/entry'
import { getCategories } from '@/api/taxonomy'
import type { Category, EntryDetail, EntryListParams, EntrySummary, PageResult } from '@/types'

// 条目列表 + 分类 + 详情缓存：条目页、首页、搜索页共用
export const useEntryStore = defineStore('entry', () => {
  const categories = ref<Category[]>([])
  const list = ref<PageResult<EntrySummary>>({ items: [], total: 0, page: 1, pageSize: 9 })
  const loading = ref(false)
  const detailCache = ref<Map<number, EntryDetail>>(new Map())
  const params = ref<EntryListParams>({ page: 1, pageSize: 9, order: 'latest' })

  async function fetchCategories(force = false) {
    if (categories.value.length && !force) return categories.value
    categories.value = await getCategories()
    return categories.value
  }

  async function fetchList(overrides: EntryListParams = {}) {
    params.value = { ...params.value, ...overrides }
    loading.value = true
    try {
      list.value = await entryApi.listEntries(params.value)
    } finally {
      loading.value = false
    }
    return list.value
  }

  async function fetchDetail(id: number, force = false) {
    const cached = detailCache.value.get(id)
    if (cached && !force) return cached
    const detail = await entryApi.getEntry(id)
    detailCache.value.set(id, detail)
    return detail
  }

  function resetFilters() {
    params.value = { page: 1, pageSize: 9, order: 'latest' }
  }

  return {
    categories,
    list,
    loading,
    params,
    fetchCategories,
    fetchList,
    fetchDetail,
    resetFilters,
  }
})
