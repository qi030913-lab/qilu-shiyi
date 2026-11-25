// 对照原型专用截图：桌面 1536（与原型同宽）+ 移动 390 整页
// node _tools/cmp-shoot.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const outDir = new URL('./shots/cmp/', import.meta.url);
mkdirSync(outDir, { recursive: true });
const path = (n) => fileURLToPath(new URL(n, outDir));

const pages = ['index', 'map', 'entries', 'entry', 'works', 'teacher', 'ai', 'about'];
const browser = await chromium.launch();

for (const name of pages) {
  // 桌面 1536（原型同宽）
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:4610/${name}.html`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path(`${name}-d1536.png`), fullPage: true });
  console.log(name, 'desktop errors:', errors.length ? errors : 'none');
  await ctx.close();
}

for (const name of pages) {
  // 移动 390 整页
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:4610/${name}.html`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path(`${name}-m390.png`), fullPage: true });
  console.log(name, 'mobile errors:', errors.length ? errors : 'none');
  await ctx.close();
}

await browser.close();
console.log('done ->', fileURLToPath(outDir));
