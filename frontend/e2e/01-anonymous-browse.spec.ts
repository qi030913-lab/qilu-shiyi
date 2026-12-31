import { expect, test } from '@playwright/test'

// 链路 1：匿名浏览 —— 首页 → 条目列表 → 条目详情，全程无登录态、无死链
test.describe('链路1 匿名浏览', () => {
  test('首页 → 列表 → 详情内容连贯', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.home-hero__title')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('qilu_token'))).toBeNull()

    await page.goto('/entries')
    const firstCard = page.locator('.entry-card').first()
    await expect(firstCard).toBeVisible()
    const title = (await firstCard.locator('.entry-card__title').innerText()).trim()
    expect(title.length).toBeGreaterThan(0)

    await firstCard.click()
    await expect(page).toHaveURL(/\/entries\/\d+/)
    await expect(page.locator('.entry-hero__title')).toContainText(title)
    // 面包屑与标签区存在，详情页骨架完整
    await expect(page.locator('.entry-breadcrumb:visible, .entry-hero__topicons:visible').first()).toBeVisible()
  })

  test('详情页知识图谱的相关条目节点与 /related 接口一致', async ({ page, request }) => {
    // 取任一可见条目：有规则边时 relatedIds 来自 EntryRelation，否则同分类热门兜底
    const first = await request.get('/api/v1/entries?pageSize=1').then((r) => r.json())
    const id = first.items[0].id
    // 组件实际消费 /related 列表（注意其默认排序与 detail.relatedIds 不保证一致）
    const relatedList = await request.get(`/api/v1/entries/${id}/related`).then((r) => r.json())
    expect(relatedList.length).toBeGreaterThan(0)

    await page.goto(`/entries/${id}`)
    // 页面含移动/PC 两个图谱实例（按视口互斥显示），首个卡片内的放射节点在
    // 隐藏容器里属性仍可读；图谱取前两条相关条目作卫星节点
    const graph = page.locator('.graph-panel').first()
    const relatedNodes = graph.locator('.kgraph__node', { hasText: '相关条目' })
    await expect(relatedNodes.first()).toBeAttached()
    const hrefs = await relatedNodes.evaluateAll((nodes) =>
      nodes.map((n) => n.getAttribute('href')),
    )
    const expected = relatedList.slice(0, 2).map((r: { id: number }) => `/entries/${r.id}`)
    expect(hrefs.sort()).toEqual([...expected].sort())
  })

  test('首页分类入口携带 categoryKey 跳到列表', async ({ page }) => {
    await page.goto('/')
    const catLink = page.locator('.home-cats__item').first()
    await expect(catLink).toBeVisible()
    const href = await catLink.getAttribute('href')
    expect(href).toMatch(/^\/entries\?categoryKey=/)
    await catLink.click()
    await expect(page).toHaveURL(/\/entries\?categoryKey=/)
    await expect(page.locator('.entry-card').first()).toBeVisible()
  })
})
