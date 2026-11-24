// AI 助手页交互冒烟：node _tools/ai-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:4610/ai.html', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };
const tap = (sel) => page.$eval(sel, (el) => el.click());

// 1. 能力卡
assert(await page.locator('.ai-cap').count() === 5, '渲染 5 张能力卡');
const soonCard = await page.locator('.ai-cap--soon').count();
assert(soonCard === 1, '以图搜图卡为敬请期待态');
assert((await page.locator('.ai-cap__soon').textContent()) === '敬请期待', '角标文案“敬请期待”');

// 2. 提问建议
assert(await page.locator('#suggestTabs button').count() === 4, '提问建议 4 个分类 Tab');
assert(await page.locator('#suggestList li').count() === 8, '默认推荐提问 8 条');
const firstQ = await page.locator('#suggestList li button').first().getAttribute('data-q');
await tap('#suggestSwap');
await page.waitForTimeout(200);
const afterSwap = await page.locator('#suggestList li button').first().getAttribute('data-q');
assert(firstQ !== afterSwap, '换一换轮换提问顺序');
await tap('#suggestTabs button[data-tab="田野探访"]');
await page.waitForTimeout(200);
assert(await page.locator('#suggestList li').count() === 6, '田野探访分类 6 条');
await tap('#suggestList li button');
await page.waitForTimeout(150);
assert((await page.inputValue('#chatText')).length > 0, '点击建议填入输入框');

// 3. 默认对话
assert(await page.locator('.msg--user').count() === 1, '默认 1 条用户提问');
assert(await page.locator('.msg--ai').count() === 1, '默认 1 条 AI 回答');
assert(await page.locator('.ai-point').count() === 4, '回答含 4 个编号要点');
assert(await page.locator('.chat-place').count() === 4, '回答含 4 个地点卡');
assert(await page.locator('.chat-refs a').count() === 3, '回答含 3 条参考来源');
assert(await page.locator('.chat-act').count() === 3, '回答含复制/有用/没用 3 个操作');

// 4. 发送：空内容 toast（先清掉上一步建议填入的文本）
await page.fill('#chatText', '');
await tap('#chatSend');
await page.waitForTimeout(250);
assert((await page.locator('.ql-toast').textContent()).includes('请先输入'), '空提问触发“请先输入”toast');
assert(await page.locator('.msg--user').count() === 1, '空提问不产生新消息');

// 5. 发送自定义问题 → 打字指示 → 兜底回答
await page.fill('#chatText', '山东有哪些非遗？');
await tap('#chatSend');
await page.waitForTimeout(120);
assert(await page.locator('#chatTyping').count() === 1, '发送后出现打字指示');
await page.waitForTimeout(900);
assert(await page.locator('#chatTyping').count() === 0, '打字指示消失');
assert(await page.locator('.msg--user').count() === 2, '追加后共 2 条用户消息');
assert(await page.locator('.msg--ai').count() === 2, '追加后共 2 条 AI 回答');

// 6. 反馈按钮切换
await page.locator('.chat-act[data-act="like"]').first().click();
await page.waitForTimeout(150);
assert(await page.locator('.chat-act[data-act="like"].is-on').count() >= 1, '“有用”按钮可点亮');

// 7. 右栏四 Tab
assert(await page.locator('#sideTabs button').count() === 4, '右栏 4 个 Tab');
assert(await page.locator('.source-item').count() === 3, '来源引用 3 条');
await tap('#sideTabs button[data-side="相关条目"]');
await page.waitForTimeout(200);
assert(await page.locator('#sidePanel .side-simple-list a').count() === 5, '相关条目 Tab 5 行');
await tap('#sideTabs button[data-side="推荐路线"]');
await page.waitForTimeout(200);
assert(await page.locator('#sidePanel .side-simple-list a').count() === 3, '推荐路线 Tab 3 行');
await tap('#sideTabs button[data-side="延伸探索"]');
await page.waitForTimeout(200);
assert(await page.locator('#sidePanel .side-simple-list a').count() === 4, '延伸探索 Tab 4 行');
await tap('#sideTabs button[data-side="来源引用"]');
await page.waitForTimeout(200);

// 8. 固定右栏与底部
assert(await page.locator('#relatedGrid a').count() === 5, '相关文化条目 5 个');
assert(await page.locator('#routeMeta span').count() === 3, '研学路线 3 项元信息');
assert(await page.locator('#qaGrid .qa-card').count() === 3, '学生问答示例 3 张');
assert(await page.locator('#knowGrid .know-card').count() === 3, '知识卡片 3 张');
assert(await page.locator('#supportGrid .support-tile').count() === 4, 'AI 学习支持 4 项');

// 9. 模式开关
const chip = page.locator('.mode-chip[data-mode="deep"]');
const wasOn = await chip.evaluate((el) => el.classList.contains('is-on'));
await chip.click();
await page.waitForTimeout(150);
assert(await chip.evaluate((el) => el.classList.contains('is-on')) === !wasOn, '深度思考开关可切换');

// 10. 多视口横向溢出 + 面板实测宽度
for (const w of [1440, 1280, 768, 390]) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.waitForTimeout(350);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
}
const panelMeasure = await page.evaluate(() => {
  const p = document.querySelector('.ai-chat').getBoundingClientRect();
  return { right: Math.round(p.right), vw: window.innerWidth };
});
assert(panelMeasure.right <= panelMeasure.vw,
  `390px 对话面板右缘在视口内 (right=${panelMeasure.right}, vw=${panelMeasure.vw})`);

assert(errors.length === 0, '全程无 console error: ' + JSON.stringify(errors));
await browser.close();
console.log('\n全部通过');
