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
    await expect(page.locator('.detail-hero__title')).toContainText(title)
    // 面包屑与标签区存在，详情页骨架完整
    await expect(page.locator('.detail-breadcrumb')).toBeVisible()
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
