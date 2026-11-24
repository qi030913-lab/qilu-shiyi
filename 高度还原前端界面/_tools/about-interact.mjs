// 关于我们页交互冒烟：node _tools/about-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:4610/about.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };

// 1. 平台介绍
const introText = await page.textContent('#introText');
assert(introText.includes('乡土活态文化数字中枢'), '平台介绍正文渲染');
const tags = await page.textContent('#introTags');
['收集', '整理', '连接', '传承', '创造'].forEach((t) => assert(tags.includes(t), `介绍标签含「${t}」`));
assert((await page.locator('#introBrush .brush').count()) === 1, '介绍区毛笔金句渲染');

// 2. 平台定位
assert(await page.locator('.position-item').count() === 4, '平台定位 4 项');
const posNames = await page.locator('.position-item b').allTextContents();
['文化资源库', '文化连接器', '青年实践平台', '文化创新引擎'].forEach((n, i) =>
  assert(posNames[i] === n, `定位项 ${n}`));

// 3. 三理念水彩圆
assert(await page.locator('.mode-circle').count() === 3, '三理念 3 个水彩圆');
const modeNames = await page.locator('.mode-circle b').allTextContents();
assert(modeNames.join('|') === '人工智能|在地化|共建式', '三理念名称与顺序');

// 4. 平台价值
assert(await page.locator('.value-item').count() === 4, '平台价值 4 宫格');
assert(await page.locator('.value-item img').count() === 4, '价值卡 4 张配图');

// 5. 技术方案四层
assert(await page.locator('.tech-layer').count() === 4, '技术方案 4 层');
const cellCounts = await page.locator('.tech-layer').evaluateAll((els) =>
  els.map((el) => el.querySelectorAll('.tech-cell').length));
assert(JSON.stringify(cellCounts) === JSON.stringify([5, 3, 4, 4]), `每层单元数 5/3/4/4（实际 ${cellCounts.join('/')}）`);
const layerNames = await page.locator('.tech-layer__label b').allTextContents();
assert(layerNames.join('|') === '应用层|AI能力层|数据层|基础设施层', '四层名称与顺序');

// 6. 共建模式
assert(await page.locator('.partner-card').count() === 2, '共建双方 2 张学院卡');
assert(await page.locator('.partner-cross').count() === 1, '共建联动叉号 1 个');
assert(await page.locator('.partner-card li').count() === 8, '两学院共 8 条共建要点');

// 7. 三年规划
assert(await page.locator('.road-year').count() === 3, '三年规划 3 个年份块');
assert(await page.locator('.road-arrow').count() === 2, '年份间箭头 2 个');
assert(await page.locator('.road-year__checks li').count() === 12, '三年共 12 条勾选任务');
assert(await page.locator('.road-stat').count() === 9, '三年共 9 项指标');
const glyphs = await page.locator('.road-glyph').allTextContents();
assert(glyphs.join('|') === '库|链|产出', '年份大字 库/链/产出');
assert(await page.locator('.roadmap-aside').count() === 1, '竖排装饰文案存在');

// 8. 图标注入无遗漏（页面内 data-icon 全部替换为 svg）
const pendingIcons = await page.locator('[data-icon]:not([data-icon-done])').count();
assert(pendingIcons === 0, '所有 data-icon 完成 SVG 注入');

// 9. 切移动端：布局重排
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);
const partnerGrid = await page.$eval('.partner-box', (el) => getComputedStyle(el).gridTemplateColumns);
assert(partnerGrid.split(' ').length === 1, '移动端共建卡纵排');
const flowCols = await page.$eval('.roadmap-flow', (el) => getComputedStyle(el).gridTemplateColumns);
assert(flowCols.split(' ').length === 1, '移动端时间线纵排');
assert(await page.locator('.roadmap-aside').isHidden(), '移动端隐藏竖排装饰文案');

// 10. 多视口横向溢出
for (const w of [1440, 1280, 768, 390]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(300);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
}

assert(errors.length === 0, '全程无 console error: ' + JSON.stringify(errors));
await browser.close();
console.log('\n全部通过');
