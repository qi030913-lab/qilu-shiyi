import { ref, type Ref } from 'vue'
import type { PageResult } from '@/types'

export interface PagedListFetcher<T> {
  (params: { page: number; pageSize: number }): Promise<PageResult<T>>
}

// 服务端分页列表通用脚手架：items/total/page/pageSize/loading + load/goPage/resetAndLoad。
// 错误提示由 api/http 拦截器统一负责，这里不再逐页 catch。
export function usePagedList<T>(fetcher: PagedListFetcher<T>, initialPageSize = 10) {
  const items = ref<T[]>([]) as Ref<T[]>
  const total = ref(0)
  const page = ref(1)
  const pageSize = ref(initialPageSize)
  const loading = ref(false)

  async function load() {
    loading.value = true
    try {
      const resp = await fetcher({ page: page.value, pageSize: pageSize.value })
      items.value = resp.items
      total.value = resp.total
    } finally {
      loading.value = false
    }
  }

  function goPage(p: number) {
    if (p === page.value) return
    page.value = p
    return load()
  }

  function resetAndLoad() {
    page.value = 1
    return load()
  }

  return { items, total, page, pageSize, loading, load, goPage, resetAndLoad }
}