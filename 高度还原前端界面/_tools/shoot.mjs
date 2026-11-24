// 截图脚本：node _tools/shoot.mjs [url]
// 复用 frontend/node_modules 中的 Playwright
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';

const base = process.argv[2] || 'http://127.0.0.1:4610/';
const outDir = new URL('./shots/', import.meta.url);
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
mkdirSync(outDir, { recursive: true });
const pageName = new URL(base).pathname.replace(/^\//, '').replace(/\.html?$/, '').replace(/\/$/, '') || 'home';
const shotPath = (name) => fileURLToPath(new URL(`${pageName}-${name}.png`.replace('.png.png', '.png'), outDir));

const browser = await chromium.launch();

const targets = [
  { name: 'desktop-1440', width: 1440, height: 1000, full: true },
  { name: 'mobile-390', width: 390, height: 844, full: true, mobile: true },
  { name: 'mobile-top', width: 390, height: 844, full: false, mobile: true },
];

for (const t of targets) {
  const ctx = await browser.newContext({
    viewport: { width: t.width, height: t.height },
    deviceScaleFactor: t.mobile ? 2 : 1,
    isMobile: !!t.mobile,
    hasTouch: !!t.mobile,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: shotPath(t.name + '.png'), fullPage: t.full });
  console.log(t.name, 'errors:', errors.length ? errors : 'none');
  await ctx.close();
}
await browser.close();
