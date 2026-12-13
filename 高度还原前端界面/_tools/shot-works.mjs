// 学生成果页 1536/768/390 截图 + 溢出/结构断言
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
  await page.goto('http://127.0.0.1:4610/works.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  const probe = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const r = (el) => el ? (() => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; })() : null;
    return {
      brandHero: document.querySelectorAll('.hero--brand').length,
      titledHero: document.querySelectorAll('.hero--titled').length,
      worksHead: q('.works-head') ? getComputedStyle(q('.works-head')).display : null,
      stats: document.querySelectorAll('.stat-card').length,
      statSize: r(q('.stat-card')),
      banner: r(q('.publish-banner')),
      bannerDisplay: q('.publish-banner') ? getComputedStyle(q('.publish-banner')).display : null,
      workCards: document.querySelectorAll('.work-card').length,
      workGrid: r(q('.work-grid')),
      mapCanvas: !!q('#worksMap canvas'),
      courseCanvas: !!q('#courseChart canvas'),
      growthCanvas: !!q('#growthChart canvas'),
      netNodes: document.querySelectorAll('.net-node').length,
      photoAvatars: document.querySelectorAll('.work-card .avatar--photo, .net-node .avatar--photo').length,
    };
  });
  await page.screenshot({ path: path(`works-${label}.png`), fullPage: true });
  if (w === 390) {
    for (const sel of ['.page-head', '.works-stats', '.publish-banner', '.works-gallery', '.panel--map', '.panel--growth', '.panel--course', '.panel--network']) {
      const el = await page.$(sel);
      /* page-head 在移动段 display:none，跳过不可见元素避免截图超时 */
      const visible = el ? await el.isVisible().catch(() => false) : false;
      if (visible) await el.screenshot({ path: path(`works-m390-${sel.replace(/[.#]/g, '').replace(/[^\w-]/g, '_')}.png`) });
    }
  }
  console.log(label, 'scrollWidth=', sw, sw <= w ? 'OK' : 'OVERFLOW', 'errors:', errors.length ? errors : 'none');
  console.log('  probe:', JSON.stringify(probe));
  await ctx.close();
}
await browser.close();
