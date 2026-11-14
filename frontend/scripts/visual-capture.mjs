/**
 * 视觉还原对照截图采集：对运行中的栈（默认 http://localhost:8080）按
 * 桌面 1440×900 / 移动 390×844 两个视口，采集 7 条公开路由 + 教师工作台
 * 的全页截图，输出到 visual-review/<视口>/<页面>.png，供与 reference/ 原型逐屏对照。
 *
 * 用法：node scripts/visual-capture.mjs [baseUrl]
 * 教师页通过真实 /auth/login 端点换 token，addInitScript 注入 qilu_token。
 */
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const BASE = process.argv[2] || process.env.VISUAL_BASE || 'http://localhost:8080'
const OUT = path.resolve('visual-review')

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  { name: 'mobile', width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
]

// 与 reference/ 原型的页面映射（PC1=works PC2=workspace PC3=home PC4=detail PC5=about PC6=ai；
// M1=home M2=map M3=entries M4=detail M5=workspace M6=works M7=about）
const PUBLIC_PAGES = [
  { route: '01-home', path: '/' },
  { route: '02-map', path: '/map' },
  { route: '03-entries', path: '/entries' },
  { route: '04-entry-detail', path: '/entries/1' },
  { route: '05-works', path: '/works' },
  { route: '06-ai', path: '/ai' },
  { route: '07-about', path: '/about' },
]
const TEACHER_PAGES = [{ route: '08-workspace', path: '/workspace/dashboard' }]

async function teacherToken() {
  const resp = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'demo_teacher_1', password: 'demo123456' }),
  })
  if (!resp.ok) throw new Error(`教师登录失败：${resp.status} ${await resp.text()}`)
  return (await resp.json()).token
}

async function shoot(browser, vp, pages, token) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.deviceScaleFactor,
    isMobile: vp.isMobile,
    hasTouch: vp.hasTouch,
    locale: 'zh-CN',
  })
  if (token) {
    await context.addInitScript((value) => localStorage.setItem('qilu_token', value), token)
  }
  const page = await context.newPage()
  const dir = path.join(OUT, vp.name)
  await mkdir(dir, { recursive: true })

  for (const item of pages) {
    const url = BASE + item.path
    process.stdout.write(`[${vp.name}] ${item.route} ... `)
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45_000 })
    // ECharts/GeoJSON 懒加载与水墨纹理需要额外帧稳定时间
    await page.waitForTimeout(1800)
    await page.screenshot({ path: path.join(dir, `${item.route}.png`), fullPage: true })
    console.log('ok')
  }
  await context.close()
}

const browser = await chromium.launch()
try {
  const token = await teacherToken()
  for (const vp of VIEWPORTS) {
    await shoot(browser, vp, PUBLIC_PAGES, null)
    await shoot(browser, vp, TEACHER_PAGES, token)
  }
  console.log(`\n截图完成 → ${OUT}`)
} finally {
  await browser.close()
}
