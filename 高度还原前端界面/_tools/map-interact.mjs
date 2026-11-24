// 文化地图页交互冒烟：node _tools/map-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:4610/map.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };

// 1. 初始济南态
assert(await page.textContent('#ccName') === '济南市', '初始城市名片为济南市');
assert(await page.locator('.district-card').count() === 6, '济南辖区渲染 6 张卡');
assert(await page.$eval('#countySel', (el) => !el.disabled), '县区下拉可用');

// 2. 下拉切换青岛
await page.selectOption('#citySel', '青岛市');
await page.waitForTimeout(400);
assert(await page.textContent('#ccName') === '青岛市', '切换后名片变为青岛市');
assert(await page.textContent('#crumbCity') === '青岛市', '面包屑同步为青岛市');
assert(await page.$eval('#districtEmpty', (el) => !el.hidden), '非济南城市显示辖区空态');
assert(await page.$eval('#countySel', (el) => el.disabled), '非济南城市县区下拉禁用');
const qingdaoStat = await page.textContent('.city-stat__value');
assert(qingdaoStat === '1,876', '青岛指标 1,876 正确');

// 3. 切回济南
await page.selectOption('#citySel', '济南市');
await page.waitForTimeout(400);
assert(await page.locator('.district-card').count() === 6, '切回济南后辖区恢复 6 张');

// 4. 切换城市按钮（循环到下一个；DOM click 绕过 fixed TabBar 的命中遮挡）
await page.$eval('#switchCity', (el) => el.click());
await page.waitForTimeout(400);
assert(await page.textContent('#ccName') === '青岛市', '切换城市按钮轮至青岛市');
await page.selectOption('#citySel', '济南市');

// 5. 缩放按钮
const z0 = await page.$eval('#mapChart canvas', () => true);
assert(z0, '地图 canvas 已渲染');
await page.click('#zoomIn');
await page.waitForTimeout(300);
await page.click('#zoomOut');
await page.waitForTimeout(300);

// 6. 县区选择 toast
await page.selectOption('#countySel', { index: 1 });
await page.waitForTimeout(300);
assert(await page.locator('.ql-toast').count() >= 1, '县区选择触发 toast');

// 7. 多视口横向溢出检查
for (const w of [1440, 1280, 768, 390]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(350);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
}

assert(errors.length === 0, '全程无 console error: ' + JSON.stringify(errors));
await browser.close();
console.log('\n全部通过');
