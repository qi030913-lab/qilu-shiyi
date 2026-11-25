// 临时：首页桌面 1536 / 移动 390 截图 + 溢出与 console error 断言
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const outDir = new URL('./shots/cmp/', import.meta.url);
mkdirSync(outDir, { recursive: true });
const path = (n) => fileURLToPath(new URL(n, outDir));
const browser = await chromium.launch();

for (const [label, w] of [['d1536', 1536], ['t768', 768], ['m390', 390]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  await page.screenshot({ path: path(`index-${label}.png`), fullPage: true });
  console.log(label, 'scrollWidth=', sw, 'innerW=', w, sw <= w ? 'OK' : 'OVERFLOW', 'errors:', errors.length ? errors : 'none');
  await ctx.close();
}
await browser.close();
