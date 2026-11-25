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
const imgLoaded = (sel) => page.$eval(sel, (el) => el.complete && el.naturalWidth > 0).catch(() => false);
const display = (sel) => page.$eval(sel, (el) => getComputedStyle(el).display);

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

// 3b. 原型还原：机器人头像 / 泉水专用四图 / 间隔号（对照 齐鲁拾遗6.jpg）
const avatarSrc = await page.$eval('.msg__avatar--ai img', (el) => el.getAttribute('src'));
assert(avatarSrc === 'assets/img/extras/robot-mascot.jpeg', 'AI 头像为机器人吉祥物图片');
assert(await imgLoaded('.msg__avatar--ai img'), '机器人头像加载成功');
const placeSrcs = await page.$$eval('.chat-place img', (els) => els.map((el) => el.getAttribute('src')));
assert(placeSrcs.join('|') === [
  'assets/img/extras/spring-baotu.jpeg',
  'assets/img/extras/spring-daming.jpeg',
  'assets/img/extras/spring-heihu.jpeg',
  'assets/img/extras/spring-wulong.jpeg',
].join('|'), '泉水四图为专用素材（趵突/大明湖/黑虎/五龙潭）');
assert((await page.locator('.chat-place__sub').allTextContents()).join('|') ===
  '天下第一泉|泉城明珠|泉水映石，声如虎啸|潭深泉涌，古韵悠长', '四地点描述小字与原型一致');
assert(await page.locator('.hero-title-sep').count() === 1, 'Hero 间隔号走专用 span（非毛笔大字）');
const sepFs = await page.$eval('.hero-title-sep', (el) => parseFloat(getComputedStyle(el).fontSize));
const titleFs = await page.$eval('.hero-latin', (el) => parseFloat(getComputedStyle(el).fontSize));
assert(sepFs < titleFs * 0.6, `间隔号字号显著小于标题（${Math.round(sepFs)} < ${Math.round(titleFs)}）`);
assert(await display('.ai-vertical') === 'none', '1440 视口竖排装饰隐藏（留白带不足）');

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
const relatedSrcs = await page.$$eval('#relatedGrid img', (els) => els.map((el) => el.getAttribute('src')));
assert(relatedSrcs.every((s) => s.startsWith('assets/img/')), '相关条目五图路径全部有效');
assert(relatedSrcs.filter((s) => s.includes('spring-')).length === 3, '相关条目前三项为泉水素材');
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
for (const w of [1440, 1280, 860, 768, 390]) {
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
await ctx.close();

/* ---------- 宽屏竖排装饰：1536 单列不重叠 / 1720 恢复原型三列 ---------- */
for (const [w, threeCol] of [[1536, false], [1720, true]]) {
  const wctx = await browser.newContext({ viewport: { width: w, height: 1024 } });
  const wp = await wctx.newPage();
  await wp.goto('http://127.0.0.1:4610/ai.html', { waitUntil: 'networkidle' });
  await wp.waitForTimeout(500);
  const geo = await wp.evaluate(() => {
    const v = document.querySelector('.ai-vertical');
    const wrap = document.querySelector('.ai-wrap');
    const vb = v.getBoundingClientRect();
    const wb = wrap.getBoundingClientRect();
    const br = v.querySelector('br');
    return {
      display: getComputedStyle(v).display,
      vL: Math.round(vb.left), vR: Math.round(vb.right), vW: Math.round(vb.width),
      wrapR: Math.round(wb.right), vw: window.innerWidth,
      brDisplay: br ? getComputedStyle(br).display : null,
      seal: v.querySelectorAll('.ai-vertical__seal').length,
    };
  });
  assert(geo.display === 'block', `${w} 视口竖排装饰显示`);
  assert(geo.vR <= geo.vw && geo.vL >= geo.wrapR - 4,
    `${w} 视口竖排落在留白带不压内容（l=${geo.vL}, wrapR=${geo.wrapR}, r=${geo.vR}/${geo.vw}）`);
  assert(geo.brDisplay === (threeCol ? 'inline' : 'none'),
    `${w} 视口竖排${threeCol ? '恢复三列（br 生效）' : '单列连排（br 隐藏）'}`);
  if (!threeCol) assert(geo.vW < 40, `1536 单列盒宽收窄入留白带（${geo.vW}px）`);
  assert(geo.seal === 1, `${w} 视口竖排带红色方形拾遗印章`);
  const sw = await wp.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= w, `${w} 视口无横向溢出 (scrollWidth=${sw})`);
  await wctx.close();
}

await browser.close();
console.log('\n全部通过');
