/**
 * 字体与资源诊断探针：定位截图中的豆腐块/缺字与 404 资源。
 * 用法：node scripts/font-probe.mjs [baseUrl]
 */
import { chromium } from '@playwright/test'

const BASE = process.argv[2] || 'http://localhost:5173'
const FAMILIES = [
  'Ma Shan Zheng',
  'Noto Serif SC',
  'Source Han Serif SC',
  'PingFang SC',
  'Microsoft YaHei',
  'Noto Sans SC',
  'LiSu',
  'STKaiti',
  'KaiTi',
  'STSong',
  'SimSun',
  'system-ui',
  'serif',
  'sans-serif',
]
const STACKS = {
  brush: "'Ma Shan Zheng','LiSu','STKaiti','KaiTi','STSong',serif",
  song: "'Noto Serif SC','Source Han Serif SC','STSong','SimSun',serif",
  sans: "'PingFang SC','Microsoft YaHei','Noto Sans SC',system-ui,sans-serif",
}
// 截图中疑似缺字的字符
const GLYPHS = ['州', '南', '东', '滨', '德', '济', '·', '齐', '鲁']

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

const failed = []
const consoleErrors = []
page.on('response', (r) => {
  if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`)
})
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text())
})

await page.goto(`${BASE}/map`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)

const report = await page.evaluate(
  ({ FAMILIES, STACKS, GLYPHS }) => {
    const out = { families: {}, stacks: {}, computed: [], glyphFallback: {} }

    // 1. 各命名字体在当前浏览器是否可用
    for (const f of FAMILIES) {
      out.families[f] = document.fonts.check(`16px "${f}"`)
    }

    // 2. 整栈能否渲染特定字符（false = 栈内无字体可渲染该字）
    for (const [key, stack] of Object.entries(STACKS)) {
      out.stacks[key] = {}
      for (const g of GLYPHS) {
        out.stacks[key][g] = document.fonts.check(`20px ${stack}`, g)
      }
    }

    // 3. 关键元素实际生效的 font-family
    const selectors = [
      ['AI 标题(·)', 'a[href*="ai"], .page-hero__title, h1'],
      ['地图卡片标题', '.region-card__title, .map-card__title, h2'],
    ]
    for (const [, sel] of selectors) {
      const el = document.querySelector(sel)
      if (el) {
        const cs = getComputedStyle(el)
        out.computed.push({ sel, text: el.textContent?.trim().slice(0, 20), fontFamily: cs.fontFamily })
      }
    }

    // 4. 用 canvas 测量 .notdef：缺字通常与后备字符等宽（heuristic）
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    for (const [key, stack] of Object.entries(STACKS)) {
      ctx.font = `20px ${stack}`
      const wKnown = ctx.measureText('齐').width
      out.glyphFallback[key] = { knownWidth_齐: wKnown }
      for (const g of GLYPHS) {
        out.glyphFallback[key][g] = ctx.measureText(g).width
      }
    }
    return out
  },
  { FAMILIES, STACKS, GLYPHS },
)

console.log('===== 命名字体可用性（document.fonts.check）=====')
for (const [f, ok] of Object.entries(report.families)) console.log(`${ok ? '✓' : '✗'} ${f}`)

console.log('\n===== 字体栈对疑似缺字的覆盖（false=整栈渲染不了）=====')
for (const [stack, chars] of Object.entries(report.stacks)) {
  console.log(`[${stack}]`)
  for (const [g, ok] of Object.entries(chars)) console.log(`   ${g} ${ok ? '✓' : '✗ 缺字'}`)
}

console.log('\n===== 关键元素生效字体 =====')
for (const c of report.computed) console.log(`(${c.sel}) "${c.text}" → ${c.fontFamily}`)

console.log('\n===== canvas 字形宽度（同栈内宽度异常一致可能为 .notdef）=====')
for (const [stack, w] of Object.entries(report.glyphFallback)) console.log(`[${stack}]`, w)

console.log('\n===== 4xx/5xx 资源 =====')
console.log(failed.length ? failed.join('\n') : '无')
console.log('\n===== console 错误 =====')
console.log(consoleErrors.length ? [...new Set(consoleErrors)].join('\n') : '无')

await browser.close()
