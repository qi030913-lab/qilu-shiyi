import { expect, test } from '@playwright/test'

// 链路 3：全文搜索 —— ngram 中文命中、结果可进详情、无结果空态
test.describe('链路3 全文搜索', () => {
  test('中文关键词命中条目并可进入详情', async ({ page }) => {
    await page.goto('/search?q=%E9%A3%8E%E7%AD%9D') // 风筝
    await expect(page.locator('.search-result-head')).toContainText('风筝')
    const cards = page.locator('.entry-card')
    await expect(cards.first()).toBeVisible()
    const total = await cards.count()
    expect(total).toBeGreaterThan(0)

    await cards.first().click()
    await expect(page).toHaveURL(/\/entries\/\d+/)
    await expect(page.locator('.detail-hero__title')).toBeVisible()
  })

  test('无结果关键词展示空态而非报错', async ({ page }) => {
    await page.goto('/search?q=' + encodeURIComponent('旮旯鎏金饕餮不存在词'))
    await expect(page.locator('.empty-state__text')).toHaveText('没有找到相关条目')
    await expect(page.locator('.entry-card')).toHaveCount(0)
  })

  test('桌面端头部搜索框回车跳转搜索页', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', '移动端头部搜索收在汉堡菜单内，走 /search 直链即可')
    await page.goto('/')
    const input = page.locator('.header-search__input')
    await expect(input).toBeVisible()
    await input.fill('济南')
    await input.press('Enter')
    await expect(page).toHaveURL(/\/search\?q=/)
    await expect(page.locator('.entry-card').first()).toBeVisible()
  })
})
