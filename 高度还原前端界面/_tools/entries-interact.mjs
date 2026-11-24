// 文化条目列表页交互冒烟：node _tools/entries-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:4610/entries.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };
const tap = (sel) => page.$eval(sel, (el) => el.click());

// 1. 初始态
assert(await page.locator('.cat-pill').count() === 7, '渲染 7 个分类');
assert(await page.locator('#listTabs button').count() === 4, '渲染 4 个 Tab');
assert(await page.locator('.list-card').count() === 5, '初始渲染 5 张条目卡');
assert((await page.textContent('#listTotal')).trim() === '3,568', '总条目数 3,568');
assert(await page.$eval('#loadMore', (el) => !el.disabled), '加载更多按钮可用');
assert((await page.textContent('#listTabs button.is-active')).trim() === '最新发布', '默认选中最新发布');

// 2. 分类过滤（点“老家味道” food）
await tap('.cat-pill[data-cat="food"]');
await page.waitForTimeout(300);
const foodCards = await page.locator('.list-card').count();
assert(foodCards >= 1 && foodCards <= 5, `food 分类过滤生效（${foodCards} 张）`);
assert(await page.$eval('.cat-pill[data-cat="food"]', (el) => el.classList.contains('is-active')), '分类 pill 高亮');
assert((await page.textContent('#listTotal')).trim() !== '3,568', '过滤后计数切换为结果数');
// 筛选面板内 chip 同步高亮
await tap('#filterBtn');
await page.waitForTimeout(200);
assert(await page.$eval('#filterPanel', (el) => !el.hidden), '筛选面板展开');
assert(await page.$eval('#filterBtn', (el) => el.getAttribute('aria-expanded')) === 'true', 'aria-expanded=true');
assert(await page.$eval('#filterChips .chip[data-cat="food"]', (el) => el.classList.contains('is-active')), '面板 chip 与分类条联动');

// 3. 面板内点“全部”复位
await tap('#filterChips .chip[data-cat=""]');
await page.waitForTimeout(300);
assert(await page.locator('.list-card').count() === 5, '全部复位后恢复 5 张');
assert((await page.textContent('#listTotal')).trim() === '3,568', '复位后总数恢复 3,568');
await tap('#filterBtn'); // 收起面板

// 4. 关键词搜索（debounce 220ms）
await page.fill('#kwInput', '趵突泉');
await page.waitForTimeout(500);
assert(await page.locator('.list-card').count() === 1, '关键词“趵突泉”命中 1 条');
assert(await page.$eval('#listEmpty', (el) => el.hidden), '有结果时空态隐藏');
// 无结果
await page.fill('#kwInput', 'zzz不存在的内容');
await page.waitForTimeout(500);
assert(await page.locator('.list-card').count() === 0, '无匹配时卡片清空');
assert(await page.$eval('#listEmpty', (el) => !el.hidden), '显示空态文案');
assert(await page.$eval('#loadMore', (el) => el.disabled), '无结果时加载更多禁用');
await page.fill('#kwInput', '');
await page.waitForTimeout(500);

// 5. 热门推荐 Tab：按浏览量降序，2.1k 的青岛八大关应居首
await tap('#listTabs button:nth-child(2)');
await page.waitForTimeout(300);
const firstTitle = await page.textContent('.list-card__title');
assert(firstTitle.includes('AI 复原'), `热门推荐首位为 3.4k 的 AI 复原条目（实际：${firstTitle}）`);
assert((await page.textContent('#listTabs button.is-active')).trim() === '热门推荐', 'Tab 高亮切换');

// 6. 可续写 Tab：按续写数降序
await tap('#listTabs button:nth-child(4)');
await page.waitForTimeout(300);
const contTitle = await page.textContent('.list-card__title');
assert(contTitle.includes('AI 复原'), `可续写首位为续写 203 的 AI 复原条目（实际：${contTitle}）`);
await tap('#listTabs button:nth-child(1)');
await page.waitForTimeout(300);

// 7. 排序 chip（浏览最高）
await tap('#filterBtn');
await page.waitForTimeout(200);
await tap('#sortChips .chip[data-sort="hot"]');
await page.waitForTimeout(300);
const hotTitle = await page.textContent('.list-card__title');
assert(hotTitle.includes('AI 复原'), '排序 chip“浏览最高”生效');
await tap('#filterBtn');

// 8. 加载更多：5 → 10，随后禁用
assert((await page.textContent('#loadMore')).includes('加载更多'), '按钮文案为加载更多');
await tap('#loadMore');
await page.waitForTimeout(900);
assert(await page.locator('.list-card').count() === 10, '加载更多后渲染 10 张');
assert(await page.$eval('#loadMore', (el) => el.disabled), '全部加载后按钮禁用');
assert((await page.textContent('#loadMore')).includes('已经到底啦'), '禁用文案“已经到底啦”');

// 9. 卡片链接
assert(await page.$eval('.list-card', (el) => el.getAttribute('href')) === 'entry.html', '整卡链接到 entry.html');

// 10. 多视口横向溢出检查
for (const w of [1440, 1280, 768, 390]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(350);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
}

assert(errors.length === 0, '全程无 console error: ' + JSON.stringify(errors));
await browser.close();
console.log('\n全部通过');
