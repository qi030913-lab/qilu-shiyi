// 教师策展工作台交互冒烟：node _tools/teacher-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:4610/teacher.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };
const tap = (sel) => page.$eval(sel, (el) => el.click());
const rows = () => page.locator('#reviewTable .review-row:not(.review-row--head)').count();

// 1. 侧栏
assert(await page.locator('#teacherMenu a').count() === 8, '侧栏渲染 8 个菜单项');
assert(await page.locator('#teacherMenu a.is-active').count() === 1, '教师策展菜单高亮');
assert((await page.textContent('.side-badge')).trim() === '3', '消息中心 badge=3');

// 2. 功能卡：DOM 6 张，桌面可见 5 张
assert(await page.locator('.func-card').count() === 6, '功能卡 DOM 共 6 张（含移动专属）');
const hiddenMobileCard = await page.$eval('.func-card--mobile', (el) => getComputedStyle(el).display);
assert(hiddenMobileCard === 'none', '桌面端隐藏“班级管理”移动专属卡');

// 3. 专题 / 精选
assert(await page.locator('.topic-card').count() === 4, '渲染 4 个策展专题');
assert(await page.locator('.pick-card').count() === 4, '渲染 4 个精选条目');

// 4. 审核队列 Tab 过滤
assert(await rows() === 3, `默认待审核 3 行（实际 ${await rows()}）`);
await tap('#reviewTabs button[data-key="published"]');
await page.waitForTimeout(250);
assert(await rows() === 1, '已发布过滤为 1 行');
await tap('#reviewTabs button[data-key="pick"]');
await page.waitForTimeout(250);
assert(await rows() === 1, '已精选过滤为 1 行');
await tap('#reviewTabs button[data-key="all"]');
await page.waitForTimeout(250);
assert(await rows() === 5, '全部为 5 行');
await tap('#reviewTabs button[data-key="review"]');
await page.waitForTimeout(250);

// 5. 认领 / 快捷操作
assert(await page.locator('.claim-row').count() === 3, '渲染 3 条认领任务');
assert(await page.locator('.quick-card').count() === 4, '渲染 4 个快捷操作');

// 6. 看板 DOM 构件
assert(await page.locator('#wordCloud span').count() === 16, '词云 16 个词');
assert(await page.locator('#hardList li').count() === 5, '高频难点 TOP5');
assert(await page.locator('#watchList li').count() === 5, '需关注名单 5 人');
assert(await page.locator('#profileMeta li').count() === 4, '学习画像 4 项指标');

// 7. 桌面看板可见、移动看板隐藏；4 个桌面 ECharts
assert(await page.$eval('.board--desktop', (el) => getComputedStyle(el).display) !== 'none', '桌面看板可见');
assert(await page.$eval('.board--mobile', (el) => getComputedStyle(el).display) === 'none', '移动看板桌面隐藏');
const desktopCanvas = await page.locator('.board--desktop canvas').count();
assert(desktopCanvas === 4, `桌面看板 4 个图表 canvas（实际 ${desktopCanvas}）`);

// 8. 专题 Tab 切换触发 toast
await tap('#topicTabs button[data-key="我创建的"]');
await page.waitForTimeout(300);
assert(await page.locator('.ql-toast').count() >= 1, '未建数据 Tab 触发 toast 提示');

// 9. 切到移动端
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(700);
assert(await page.$eval('.teacher-side', (el) => getComputedStyle(el).display) === 'none', '移动端侧栏隐藏');
assert(await page.$eval('.teacher-profile', (el) => getComputedStyle(el).display) === 'flex', '移动端教师身份卡显示');
const mobileFuncs = await page.$$eval('.func-card', (els) => els.every((e) => getComputedStyle(e).display !== 'none'));
assert(mobileFuncs, '移动端 6 张功能卡全部可见');
assert(await page.$eval('.board--mobile', (el) => getComputedStyle(el).display) !== 'none', '移动看板显示');
assert(await page.$eval('.board--desktop', (el) => getComputedStyle(el).display) === 'none', '桌面看板移动隐藏');
assert(await page.locator('#mobileRingChart canvas').count() === 1, '移动环图 canvas 渲染');
assert(await page.$eval('.review-batch-btn', (el) => getComputedStyle(el).display) === 'none', '移动端隐藏批量审核按钮');
assert(await page.locator('#classTop li').count() === 5, '班级 TOP5 渲染');
assert(await page.locator('#mobileOutput li').count() === 2, '内容产出 2 项');
assert(await page.locator('#mobileInteract li').count() === 2, '互动数据 2 项');

// 10. 多视口横向溢出
for (const w of [1440, 1280, 768, 390]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(350);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
}

assert(errors.length === 0, '全程无 console error: ' + JSON.stringify(errors));
await browser.close();
console.log('\n全部通过');
