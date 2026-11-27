// 地图页点景局部特写：桌面 1536 / 移动 390，输出 shots/map-card-*.png
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';

const browser = await chromium.launch();
for (const [label, mobile] of [['desktop', false], ['mobile', true]]) {
  const ctx = await browser.newContext(
    mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/map.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await page.locator('.map-stage, #mapChart').first().screenshot({ path: `_tools/shots/map-card-${label}.png` });
  console.log(label, 'errors:', errors.length ? errors : 'none');
  await ctx.close();
}
await browser.close();
