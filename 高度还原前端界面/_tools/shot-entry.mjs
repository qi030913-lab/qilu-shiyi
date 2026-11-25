// 条目详情页 1536/768/390 截图 + 溢出/结构断言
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
  await page.goto('http://127.0.0.1:4610/entry.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  const probe = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const imgOk = (s) => { const el = q(s); return !!el && el.complete && el.naturalWidth > 0; };
    return {
      heroStage: !!q('.entry-hero__stage'),
      heroBg: imgOk('.entry-hero__bg img'),
      quoteImg: imgOk('#entryQuoteImg'),
      streetMap: imgOk('#streetMapImg'),
      locImg: imgOk('#locImg'),
      robot: imgOk('#aiRobotImg'),
      graphPhotos: document.querySelectorAll('.graph-node__circle--img img').length,
      relCards: document.querySelectorAll('.rel-item').length,
      miniMapGone: !q('#miniMap'),
      backBtn: !!q('#heroBack'),
      photoAvatars: document.querySelectorAll('.avatar--photo img').length,
    };
  });
  await page.screenshot({ path: path(`entry-${label}.png`), fullPage: true });
  // 移动端额外拍一张 Hero 视口内截图（规避 fullPage fixed 伪影）
  if (w === 390) await page.screenshot({ path: path('entry-m390-hero.png') });
  console.log(label, 'scrollWidth=', sw, sw <= w ? 'OK' : 'OVERFLOW', 'errors:', errors.length ? errors : 'none');
  console.log('  probe:', JSON.stringify(probe));
  await ctx.close();
}
await browser.close();
