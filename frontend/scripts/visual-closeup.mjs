/** 原生分辨率特写：定位豆腐块/标签的真实渲染（DSF2，视口截图非全页）。 */
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const BASE = process.argv[2] || 'http://localhost:5173'
const OUT = path.resolve('visual-review/closeup')
await mkdir(OUT, { recursive: true })

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })

// AI 标题（含 U+00B7）
await page.goto(`${BASE}/ai`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
await page.screenshot({ path: `${OUT}/ai-title.png`, clip: { x: 300, y: 60, width: 840, height: 140 } })

// 地图页顶部（卡片标题 brush 字体 + ECharts 市级标签）
await page.goto(`${BASE}/map`, { waitUntil: 'networkidle' })
await page.waitForTimeout(2000)
await page.screenshot({ path: `${OUT}/map-echarts.png`, clip: { x: 20, y: 250, width: 900, height: 520 } })
await page.screenshot({ path: `${OUT}/map-card-title.png`, clip: { x: 20, y: 800, width: 700, height: 120 } })

// 首页条目流（featured 空白区）
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)
const strip = page.locator('.home-strip').first()
await strip.screenshot({ path: `${OUT}/home-strip.png` })

await browser.close()
console.log('特写完成 →', OUT)
