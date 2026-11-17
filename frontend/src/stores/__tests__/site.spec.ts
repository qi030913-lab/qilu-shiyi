import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

// API 层整体打桩：本套只验证 store 的首载/回落/在途去重状态机，不触达 mock 引擎
vi.mock('@/api/site', () => ({
  getPublicLayout: vi.fn(),
  getConsoleLayout: vi.fn(),
  saveLayoutDraft: vi.fn(),
  publishLayout: vi.fn(),
  resetLayoutDraft: vi.fn(),
}))

import { getPublicLayout } from '@/api/site'
import { useSiteStore } from '@/stores/site'
import { cloneDefaultLayout } from '@/constants/siteLayout'
import type { SiteLayoutTree } from '@/types'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

describe('site store 装修树首载状态机', () => {
  it('初始持有代码默认树，未加载、无失败标记', () => {
    const store = useSiteStore()
    expect(store.tree).toEqual(cloneDefaultLayout())
    expect(store.loaded).toBe(false)
    expect(store.loadFailed).toBe(false)
    expect(store.preview).toBe(false)
  })

  it('ensureLoaded 成功后持有远端树并打上 loaded 标记', async () => {
    const remote = cloneDefaultLayout()
    remote.home.strip.pageSize = 4
    vi.mocked(getPublicLayout).mockResolvedValueOnce(remote)

    const store = useSiteStore()
    await store.ensureLoaded()

    expect(getPublicLayout).toHaveBeenCalledWith(false)
    expect(store.tree).toEqual(remote)
    expect(store.loaded).toBe(true)
    expect(store.loadFailed).toBe(false)
  })

  it('preview 选项透传给端点并记录预览标记', async () => {
    vi.mocked(getPublicLayout).mockResolvedValueOnce(cloneDefaultLayout())
    const store = useSiteStore()
    await store.ensureLoaded({ preview: true })
    expect(getPublicLayout).toHaveBeenCalledWith(true)
    expect(store.preview).toBe(true)
  })

  it('加载失败整体回落默认树并打 loadFailed，不向上抛错', async () => {
    // 先成功载入一棵定制树，再强制重拉失败，验证回落而不是保留半截状态
    const remote = cloneDefaultLayout()
    remote.branding.siteName = '远端定制站名'
    vi.mocked(getPublicLayout).mockResolvedValueOnce(remote)
    const store = useSiteStore()
    await store.ensureLoaded()
    expect(store.tree.branding.siteName).toBe('远端定制站名')

    vi.mocked(getPublicLayout).mockRejectedValueOnce(new Error('network down'))
    await expect(store.ensureLoaded({ force: true })).resolves.toBeUndefined()
    expect(store.loadFailed).toBe(true)
    expect(store.tree).toEqual(cloneDefaultLayout())
    expect(store.preview).toBe(false)
  })

  it('并发首载去重：两个在途 ensureLoaded 只发一次请求', async () => {
    vi.mocked(getPublicLayout).mockResolvedValueOnce(cloneDefaultLayout())
    const store = useSiteStore()
    await Promise.all([store.ensureLoaded(), store.ensureLoaded()])
    expect(getPublicLayout).toHaveBeenCalledTimes(1)
  })

  it('已加载后默认不重拉，force 才重新请求', async () => {
    vi.mocked(getPublicLayout).mockResolvedValue(cloneDefaultLayout() as SiteLayoutTree)
    const store = useSiteStore()
    await store.ensureLoaded()
    await store.ensureLoaded()
    expect(getPublicLayout).toHaveBeenCalledTimes(1)

    await store.ensureLoaded({ force: true })
    expect(getPublicLayout).toHaveBeenCalledTimes(2)
  })
})
