import { expect, test } from '@playwright/test'

// 链路 2：水墨地图省 → 市 → 区县三级下钻与复位（走辖区 chip，不依赖 canvas 坐标命中）
test.describe('链路2 地图三级下钻', () => {
  test('省/市/区县三级下钻面包屑与辖区面板同步，复位回省级', async ({ page }) => {
    await page.goto('/map')

    // 省级：ECharts canvas 已挂载，面包屑只有山东省，面板为「地市一览」
    await expect(page.locator('.ink-map canvas').first()).toBeVisible()
    await expect(page.locator('.ink-map__crumb-item')).toHaveText(['山东省'])
    await expect(page.locator('.panel__head h2').first()).toContainText('地市一览')

    // 下钻到第一个地市
    const cityChip = page.locator('.district-chip').first()
    const cityName = (await cityChip.locator('strong').innerText()).trim()
    await cityChip.click()
    await expect(page.locator('.ink-map__crumb-item')).toHaveText(['山东省', cityName])
    await expect(page.locator('.panel__head h2').first()).toContainText('辖区一览')
    await expect(page.locator('.region-card__name')).toHaveText(cityName)

    // 再下钻到第一个区县
    const districtChip = page.locator('.district-chip').first()
    await expect(districtChip).toBeVisible()
    const districtName = (await districtChip.locator('strong').innerText()).trim()
    await districtChip.click()
    await expect(page.locator('.ink-map__crumb-item')).toHaveText([
      '山东省',
      cityName,
      districtName,
    ])

    // 复位：回到省级单面包屑
    await page.locator('.selector-reset').click()
    await expect(page.locator('.ink-map__crumb-item')).toHaveText(['山东省'])
    await expect(page.locator('.panel__head h2').first()).toContainText('地市一览')
  })
})
