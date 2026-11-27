// 首页地图改造专项截图：node _tools/shot-home-map.mjs
// 产物：shots/home-map-desktop.png（地图卡特写）/ home-map-mobile.png（移动特写）/ home-map-full-*.png（整页）
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
import { fileURLToPath } from 'node:url';

const shot = (p) => fileURLToPath(new URL('./shots/' + p, import.meta.url));
const browser = await chromium.launch();

/* 桌面 1536（对照 齐鲁拾遗3.jpg） */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500); // 等点景抠白二次 setOption
  await page.locator('.map-card').screenshot({ path: shot('home-map-desktop.png') });
  await page.screenshot({ path: shot('home-map-full-desktop.png'), fullPage: true });
  console.log('桌面 errors:', errors.length ? JSON.stringify(errors) : '无');
  await ctx.close();
}

/* 移动 390（对照 手机版1.jpg） */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.locator('.map-card').screenshot({ path: shot('home-map-mobile.png') });
  await page.screenshot({ path: shot('home-map-full-mobile.png'), fullPage: true });
  console.log('移动 errors:', errors.length ? JSON.stringify(errors) : '无');
  await ctx.close();
}

await browser.close();
console.log('截图完成 -> _tools/shots/home-map-*.png');
