// AI 助手页 1536/768/390 截图 + 原型还原探针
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
  await page.goto('http://127.0.0.1:4610/ai.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  const probe = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const qa = (s) => Array.from(document.querySelectorAll(s));
    const cs = (el) => el ? getComputedStyle(el).display : null;
    return {
      heroTitle: q('.hero__title') ? q('.hero__title').textContent.replace(/\s+/g, '') : null,
      verticalDisplay: cs(q('.ai-vertical')),
      aiAvatarImgs: qa('.msg__avatar--ai img').map((i) => i.getAttribute('src')),
      placeImgs: qa('.chat-place img').map((i) => i.getAttribute('src')),
      relatedImgs: qa('#relatedGrid img').map((i) => i.getAttribute('src')),
      caps: qa('.ai-cap').length,
      points: qa('.ai-point').length,
      canvases: qa('canvas').length,
    };
  });
  await page.screenshot({ path: path(`ai-${label}.png`), fullPage: true });
  if (w === 1536) {
    for (const sel of ['.hero', '.ai-caps', '.ai-shell', '.ai-bottom']) {
      const el = await page.$(sel);
      if (el) await el.screenshot({ path: path(`ai-d1536-${sel.replace(/[.#]/g, '').replace(/[^\w-]/g, '_')}.png`) });
    }
  }
  if (w === 390) {
    for (const sel of ['.ai-caps', '.ai-chat', '.ai-right']) {
      const el = await page.$(sel);
      if (el) await el.screenshot({ path: path(`ai-m390-${sel.replace(/[.#]/g, '').replace(/[^\w-]/g, '_')}.png`) });
    }
  }
  console.log(label, 'scrollWidth=', sw, sw <= w ? 'OK' : 'OVERFLOW', 'errors:', errors.length ? errors : 'none');
  console.log('  probe:', JSON.stringify(probe));
  await ctx.close();
}
await browser.close();
