/**
 * 移动端横向溢出探测：区分「视图级可滚动溢出」与「滚动容器内部的预期超宽」。
 * 用法：node scripts/overflow-probe.mjs [baseUrl] [route]
 *
 * 判定口径：
 *  - viewportScroll：实际把 window 横向滚到极限后读到的 scrollX，>0 才是真页面级溢出；
 *    body overflow-x: clip 时 scrollWidth 仍可能报大，但窗口滚不动即视为合格。
 *  - 超界元素沿父链找 overflow-x 非 visible 的祖先，命中则标记 contained（预期内），
 *    否则是 page 级真凶。
 */
import { chromium } from '@playwright/test'

const BASE = process.argv[2] || 'http://localhost:5173'
const ROUTE = process.argv[3] || '/'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

page.on('console', () => {})
await page.goto(`${BASE}${ROUTE}`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1500)

const result = await page.evaluate(() => {
  const de = document.documentElement
  const vw = de.clientWidth
  const clipAncestor = (el) => {
    let cur = el.parentElement
    while (cur) {
      const ox = getComputedStyle(cur).overflowX
      if (['auto', 'scroll', 'clip', 'hidden'].includes(ox)) {
        const r = cur.getBoundingClientRect()
        return { cls: (cur.className && cur.className.toString().slice(0, 50)) || cur.tagName, ox, width: Math.round(r.width) }
      }
      cur = cur.parentElement
    }
    return null
  }
  const found = []
  document.querySelectorAll('*').forEach((el) => {
    const r = el.getBoundingClientRect()
    if (r.width === 0) return
    if (r.right > vw + 1 || r.left < -1) {
      const container = clipAncestor(el)
      found.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className && el.className.toString().slice(0, 60)) || '',
        left: Math.round(r.left),
        right: Math.round(r.right),
        width: Math.round(r.width),
        contained: Boolean(container),
        container: container ? `${container.cls} (overflow-x:${container.ox}, w=${container.width})` : '',
      })
    }
  })
  // 实测窗口级横向滚动能力
  window.scrollTo(9999, 0)
  const viewportScroll = Math.round(window.scrollX)
  window.scrollTo(0, 0)
  return {
    vw,
    docScrollWidth: de.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    htmlOverflowX: getComputedStyle(de).overflowX,
    bodyOverflowX: getComputedStyle(document.body).overflowX,
    viewportScroll,
    pageOffenders: found.filter((f) => !f.contained).slice(0, 15),
    containedSample: found.filter((f) => f.contained).slice(0, 5),
  }
})

console.log(`路由 ${ROUTE}：视口 ${result.vw}px`)
console.log(
  `scrollWidth 文档=${result.docScrollWidth} body=${result.bodyScrollWidth} | ` +
  `overflow-x html=${result.htmlOverflowX} body=${result.bodyOverflowX} | ` +
  `窗口实测最大横向滚动=${result.viewportScroll}px`,
)
console.log(`\n页面级超界元素（无裁剪祖先）${result.pageOffenders.length} 个：`)
for (const f of result.pageOffenders) {
  console.log(`  <${f.tag} class="${f.cls}"> L=${f.left} R=${f.right} W=${f.width}`)
}
console.log(`\n容器内预期超宽（抽样 ${result.containedSample.length} 个）：`)
for (const f of result.containedSample) {
  console.log(`  <${f.tag} class="${f.cls}"> R=${f.right} → 收编于 ${f.container}`)
}
console.log(`\n结论：${result.viewportScroll === 0 ? 'PASS 窗口无法横向滚动，D2 已消除' : 'FAIL 仍可横向滚动 ' + result.viewportScroll + 'px'}`)
await browser.close()
