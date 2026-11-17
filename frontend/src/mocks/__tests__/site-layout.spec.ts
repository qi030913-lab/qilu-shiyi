import { beforeEach, describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import { resetMockSiteLayout } from '@/mocks/data/siteLayout'
import { cloneDefaultLayout } from '@/constants/siteLayout'
import type { SiteLayoutConsole, SiteLayoutTree } from '@/types'

// C5 站点装修 mock 通道：双 JSON 树、草稿/发布/乐观锁/复位/预览四态。
// 内存池是模块级单例，每个用例前复位，断言顺序不依赖其他测试文件。
describe('C5 站点装修 mock 通道', () => {
  beforeEach(() => {
    resetMockSiteLayout()
  })

  it('控制台 GET 返回播种双树：version 0、draft 等于 published 等于代码默认树、修改人均为空', async () => {
    const data = await mockRequest<SiteLayoutConsole>('/console/site-layout')
    expect(data.version).toBe(0)
    expect(data.draft).toEqual(cloneDefaultLayout())
    expect(data.published).toEqual(data.draft)
    expect(data.draftUpdatedByName).toBeNull()
    expect(data.publishedByName).toBeNull()
  })

  it('公开 GET 读 published；出口为克隆，改响应不污染内存池', async () => {
    const published = await mockRequest<SiteLayoutTree>('/site/layout')
    expect(published.home.strip.pageSize).toBe(6)
    published.home.strip.pageSize = 99

    const again = await mockRequest<SiteLayoutTree>('/site/layout')
    expect(again.home.strip.pageSize).toBe(6)
  })

  it('草稿保存只改 draft：published 与 version 不变，公开读仍是旧值', async () => {
    const tree = cloneDefaultLayout()
    tree.home.strip.pageSize = 3
    const saved = await mockRequest<SiteLayoutConsole>('/console/site-layout/draft', {
      method: 'PUT',
      body: { tree },
    })
    expect(saved.draft.home.strip.pageSize).toBe(3)
    expect(saved.published.home.strip.pageSize).toBe(6)
    expect(saved.version).toBe(0)
    expect(saved.draftUpdatedByName).toBe('平台管理员')

    const published = await mockRequest<SiteLayoutTree>('/site/layout')
    expect(published.home.strip.pageSize).toBe(6)
  })

  it('脏树整体 422：未知顶层键与越界 pageSize 都收 layout_validation_failed，池内不变', async () => {
    const badTop = cloneDefaultLayout() as SiteLayoutTree & { unknownBranch: object }
    badTop.unknownBranch = {}
    await expect(
      mockRequest('/console/site-layout/draft', { method: 'PUT', body: { tree: badTop } }),
    ).rejects.toMatchObject({ status: 422, code: 'layout_validation_failed' })

    const badSize = cloneDefaultLayout()
    badSize.home.strip.pageSize = 25
    await expect(
      mockRequest('/console/site-layout/draft', { method: 'PUT', body: { tree: badSize } }),
    ).rejects.toMatchObject({ status: 422, code: 'layout_validation_failed' })

    const data = await mockRequest<SiteLayoutConsole>('/console/site-layout')
    expect(data.draft.home.strip.pageSize).toBe(6)
  })

  it('发布乐观锁：过期版本 409；正确版本推进 version 且公开读立即追上', async () => {
    const tree = cloneDefaultLayout()
    tree.home.strip.pageSize = 3
    await mockRequest('/console/site-layout/draft', { method: 'PUT', body: { tree } })

    await expect(
      mockRequest('/console/site-layout/publish', { method: 'POST', body: { expectedVersion: 9 } }),
    ).rejects.toMatchObject({ status: 409, code: 'layout_version_conflict' })

    const published = await mockRequest<SiteLayoutConsole>('/console/site-layout/publish', {
      method: 'POST',
      body: { expectedVersion: 0 },
    })
    expect(published.version).toBe(1)
    expect(published.published.home.strip.pageSize).toBe(3)
    expect(published.publishedByName).toBe('平台管理员')

    const open = await mockRequest<SiteLayoutTree>('/site/layout')
    expect(open.home.strip.pageSize).toBe(3)
  })

  it('弃稿复位用 published 回灌 draft，version 不变', async () => {
    // 先发布一次只动 pageSize 的树（siteName 保持默认），再制造未发布改名后复位
    const publishedTree = cloneDefaultLayout()
    publishedTree.home.strip.pageSize = 3
    await mockRequest('/console/site-layout/draft', {
      method: 'PUT',
      body: { tree: publishedTree },
    })
    await mockRequest('/console/site-layout/publish', {
      method: 'POST',
      body: { expectedVersion: 0 },
    })

    const dirty = cloneDefaultLayout()
    dirty.branding.siteName = '又一次未保存改动'
    await mockRequest('/console/site-layout/draft', { method: 'PUT', body: { tree: dirty } })

    const reset = await mockRequest<SiteLayoutConsole>('/console/site-layout/draft/reset', {
      method: 'POST',
    })
    expect(reset.version).toBe(1)
    expect(reset.draft).toEqual(reset.published)
    expect(reset.draft.branding.siteName).toBe('齐鲁拾遗')
    expect(reset.draft.home.strip.pageSize).toBe(3)
  })

  it('预览读 draft：普通窗口仍读 published，preview=1 读到未发布草稿', async () => {
    const tree = cloneDefaultLayout()
    tree.home.cats.grid.base = 5
    await mockRequest('/console/site-layout/draft', { method: 'PUT', body: { tree } })

    const normal = await mockRequest<SiteLayoutTree>('/site/layout')
    const preview = await mockRequest<SiteLayoutTree>('/site/layout?preview=1')
    expect(normal.home.cats.grid.base).toBe(7)
    expect(preview.home.cats.grid.base).toBe(5)
  })
})
