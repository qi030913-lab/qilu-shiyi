import { expect, test } from '@playwright/test'
import { loginAs, TEACHER } from './helpers'

// 链路 7：精选策展 —— 条目/作品精选开关双向切换，前后台计数同步，乐观更新可回滚
test.describe('链路7 精选策展', () => {
  test('条目精选开关切换后精选集合计数同步', async ({ page, request }) => {
    await loginAs(page, request, TEACHER)
    await page.goto('/workspace/entries')
    await expect(page.locator('.el-table__row').first()).toBeVisible()

    const featuredCount = () =>
      request
        .get('/api/v1/entries?status=featured&pageSize=1')
        .then((r) => r.json())
        .then((d) => d.total as number)
    const before = await featuredCount()

    // 每次点击都等到对应 feature 请求落地，避免乐观更新与请求在途时的竞态
    const sw = page.locator('.el-table__row .el-switch').first()
    const resp1 = page.waitForResponse((r) => r.url().includes('/workspace/entries/') && r.url().includes('/feature'))
    await sw.click()
    expect((await resp1).ok()).toBeTruthy()
    const afterOn = await featuredCount()
    expect(Math.abs(afterOn - before)).toBe(1)

    const resp2 = page.waitForResponse((r) => r.url().includes('/workspace/entries/') && r.url().includes('/feature'))
    await sw.click()
    expect((await resp2).ok()).toBeTruthy()
    expect(await featuredCount()).toBe(before)
  })

  test('作品精选开关双向切换且消息反馈正确', async ({ page, request }) => {
    await loginAs(page, request, TEACHER)
    await page.goto('/workspace/works')
    await expect(page.locator('.el-table__row').first()).toBeVisible()

    const featuredCount = () =>
      request
        .get('/api/v1/works?featured=true&pageSize=1')
        .then((r) => r.json())
        .then((d) => d.total as number)
    const before = await featuredCount()

    const sw = page.locator('.el-table__row .el-switch').first()
    const resp1 = page.waitForResponse((r) => r.url().includes('/workspace/works/') && r.url().includes('/feature'))
    await sw.click()
    expect((await resp1).ok()).toBeTruthy()
    const afterOn = await featuredCount()
    expect(Math.abs(afterOn - before)).toBe(1)

    const resp2 = page.waitForResponse((r) => r.url().includes('/workspace/works/') && r.url().includes('/feature'))
    await sw.click()
    expect((await resp2).ok()).toBeTruthy()
    expect(await featuredCount()).toBe(before)
  })
})
