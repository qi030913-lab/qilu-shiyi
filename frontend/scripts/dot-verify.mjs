import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const shots = [
  ['http://localhost:8080/entries/110', 'visual-review/closeup/dot-entry-110.png'],
  ['http://localhost:8080/entries/166', 'visual-review/closeup/dot-entry-166.png'],
  ['http://localhost:8080/about', 'visual-review/closeup/dot-about-banner.png'],
]
for (const [url, out] of shots) {
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: out, full: false })
  console.log('ok', out)
}
await browser.close()
