// 学生成果页交互冒烟：node _tools/works-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:4610/works.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };
const tap = (sel) => page.$eval(sel, (el) => el.click());

// 1. 六指标
assert(await page.locator('.stat-card').count() === 6, '渲染 6 张指标卡');
assert((await page.textContent('.stat-card__num')).trim() === '3,568', '首张指标为 3,568 学生参与');

// 2. 作品展初始 6 件 + 5 个 Tab
assert(await page.locator('.work-card').count() === 6, '初始渲染 6 件作品');
assert(await page.locator('#workTabs button').count() === 5, '渲染 5 个作品类型 Tab');
assert(await page.$eval('#workTabs button.is-active', (el) => el.dataset.key) === 'all', '默认选中“全部”');

// 3. Tab 过滤：视频 1 件
await tap('#workTabs button[data-key="video"]');
await page.waitForTimeout(300);
assert(await page.locator('.work-card').count() === 1, '视频 Tab 过滤为 1 件');
assert((await page.textContent('.work-card__title')).includes('海的传承'), '视频作品为长岛渔民');
// 音频无作品 → 空态
await tap('#workTabs button[data-key="audio"]');
await page.waitForTimeout(300);
assert(await page.locator('.work-card').count() === 0, '音频 Tab 无作品时卡片清空');
assert(await page.$eval('#workEmpty', (el) => !el.hidden), '显示征集中空态');
await tap('#workTabs button[data-key="all"]');
await page.waitForTimeout(300);
assert(await page.locator('.work-card').count() === 6, '切回全部恢复 6 件');

// 4. ECharts 三图 canvas
const canvases = await page.locator('.works-map canvas, .course-chart canvas, .growth-chart canvas').count();
assert(canvases >= 3, `三个 ECharts 图表均渲染（canvas=${canvases}）`);

// 5. 课程图例 6 行且百分比总和 100
assert(await page.locator('#courseLegend li').count() === 6, '课程来源图例 6 项');
const pct = await page.$$eval('#courseLegend small', (els) => els.map((e) => parseInt(e.textContent, 10)));
assert(pct.reduce((a, b) => a + b, 0) === 100, `百分比合计 100%（${pct.join(',')}）`);

// 6. 续写关系网
assert(await page.locator('.net-hub').count() === 1, '关系网中心节点存在');
assert(await page.locator('.net-node').count() === 6, '关系网渲染 6 个合作节点');
const times = await page.$$eval('.net-node small', (els) => els.map((e) => e.textContent));
assert(times.includes('15次合作'), '含泰山文化 15 次合作');

// 7. 移动端发布横幅真实占位
const banner = await page.$eval('.publish-banner', (el) => {
  const s = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return { display: s.display, h: r.height, w: r.width };
});
assert(banner.display === 'flex' && banner.h > 40 && banner.w > 300, `发布横幅可见（h=${Math.round(banner.h)}）`);

// 8. 多视口横向溢出
for (const w of [1440, 1280, 768, 390]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(400);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
}

// 9. 桌面端发布横幅隐藏、页头发布按钮可见
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(400);
const desktopBanner = await page.$eval('.publish-banner', (el) => getComputedStyle(el).display);
assert(desktopBanner === 'none', '桌面端隐藏移动发布横幅');
const heroBtn = await page.$eval('.works-hero__publish', (el) => getComputedStyle(el).display !== 'none');
assert(heroBtn, '桌面端显示页头发布按钮');

assert(errors.length === 0, '全程无 console error: ' + JSON.stringify(errors));
await browser.close();
console.log('\n全部通过');
