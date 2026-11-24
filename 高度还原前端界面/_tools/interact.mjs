// 交互冒烟测试：地图图层切换 / chips / Tab / 多视口
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
import { fileURLToPath } from 'node:url';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:4610/', { waitUntil: 'networkidle' });

// 1. 卫星图层切换
await page.click('.map-toggle button[data-layer="satellite"]');
await page.waitForTimeout(600);
const satActive = await page.getAttribute('.map-toggle button[data-layer="satellite"]', 'class');
await page.screenshot({ path: fileURLToPath(new URL('./shots/desktop-satellite.png', import.meta.url)) });

// 2. 筛选 chip 单选
await page.click('.filter-chips .chip:nth-child(2)');
const chipActive = await page.textContent('.filter-chips .chip.is-active');

// 3. 条目 Tab 切换
await page.click('#entryTabs button:nth-child(3)');
const tabActive = await page.textContent('#entryTabs button.is-active');

// 4. 待建入口 toast
await page.click('.cat-card[data-cat="food"]');
await page.waitForTimeout(400);
const toast = await page.textContent('.ql-toast');

// 5. 1280 视口
await page.setViewportSize({ width: 1280, height: 900 });
await page.waitForTimeout(500);
await page.screenshot({ path: fileURLToPath(new URL('./shots/desktop-1280.png', import.meta.url)), fullPage: true });

// 6. 平板 768
await page.setViewportSize({ width: 768, height: 1024 });
await page.waitForTimeout(500);
await page.screenshot({ path: fileURLToPath(new URL('./shots/tablet-768.png', import.meta.url)), fullPage: true });

console.log(JSON.stringify({
  errors,
  satActive,
  chipActive,
  tabActive,
  toast,
}, null, 2));
await browser.close();
