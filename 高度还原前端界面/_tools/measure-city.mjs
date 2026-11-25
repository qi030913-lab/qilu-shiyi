// 临时：滚动后实测城市卡内部各元素盒模型
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:4610/map.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.locator('.city-card').scrollIntoViewIfNeeded();
await page.waitForTimeout(400);
const m = await page.evaluate(() => {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width),
      scrollW: el.scrollWidth, clientW: el.clientWidth,
      display: cs.display, gridCol: cs.gridColumn, minW: cs.minWidth, overflow: cs.overflow,
      whiteSpace: cs.whiteSpace,
    };
  };
  return {
    vw: document.documentElement.clientWidth,
    card: pick('.city-card'),
    cover: pick('.city-card__cover'),
    body: pick('.city-card__body'),
    desc: pick('.city-card__desc'),
    stats: pick('.city-stats'),
    stat0: pick('.city-stat'),
  };
});
console.log(JSON.stringify(m, null, 1));
await browser.close();
