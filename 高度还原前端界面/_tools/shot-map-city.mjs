// 临时：地图页城市卡区域的视口内真实渲染截图（排除 fullPage+fixed 伪影）
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
import { fileURLToPath } from 'node:url';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4610/map.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
const box = await page.evaluate(() => {
  const el = document.querySelector('.city-card');
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return {
    width: r.width, left: r.left, right: r.right,
    gridCols: cs.gridTemplateColumns, overflow: cs.overflow,
    bodyW: document.querySelector('.city-card__body').getBoundingClientRect().width,
    statsW: document.getElementById('cityStats').getBoundingClientRect().width,
  };
});
console.log(JSON.stringify(box, null, 1));
await page.locator('.city-card').scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.screenshot({ path: fileURLToPath(new URL('./shots/cmp/map-city-viewport.png', import.meta.url)) });
await browser.close();
