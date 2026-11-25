// 教师工作台 1536/768/390 截图 + 溢出/结构断言
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const outDir = new URL('./shots/cmp/', import.meta.url);
mkdirSync(outDir, { recursive: true });
const path = (n) => fileURLToPath(new URL(n, outDir));
const browser = await chromium.launch();

for (const [label, w] of [['d1536', 1536], ['t768', 768], ['m390', 390]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/teacher.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  const probe = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const r = (el) => el ? (() => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; })() : null;
    return {
      titledHero: !!q('.hero--brand'),
      profile: r(q('.teacher-profile')),
      profileDisplay: q('.teacher-profile') ? getComputedStyle(q('.teacher-profile')).display : null,
      funcs: document.querySelectorAll('.func-card').length,
      topics: document.querySelectorAll('.topic-card').length,
      picks: document.querySelectorAll('.pick-card').length,
      reviews: document.querySelectorAll('.review-row:not(.review-row--head)').length,
      claims: document.querySelectorAll('.claim-row').length,
      quick: document.querySelectorAll('.quick-card').length,
      boardMobile: q('.board--mobile') ? getComputedStyle(q('.board--mobile')).display : null,
      boardDesktop: q('.board--desktop') ? getComputedStyle(q('.board--desktop')).display : null,
      canvases: document.querySelectorAll('canvas').length,
    };
  });
  await page.screenshot({ path: path(`teacher-${label}.png`), fullPage: true });
  if (w === 390) {
    for (const sel of ['.teacher-profile', '.func-grid', '.panel--topic', '.panel--review', '.panel--claim', '.panel--pick', '.teacher-ai', '.board--mobile']) {
      const el = await page.$(sel);
      if (el) await el.screenshot({ path: path(`teacher-m390-${sel.replace(/[.#]/g, '').replace(/[^\w-]/g, '_')}.png`) });
    }
  }
  console.log(label, 'scrollWidth=', sw, sw <= w ? 'OK' : 'OVERFLOW', 'errors:', errors.length ? errors : 'none');
  console.log('  probe:', JSON.stringify(probe));
  await ctx.close();
}
await browser.close();
