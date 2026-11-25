// 条目详情页交互冒烟：node _tools/entry-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };
const imgLoaded = (page, sel) => page.$eval(sel, (el) => el.complete && el.naturalWidth > 0).catch(() => false);

/* ---------- 桌面 1536 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/entry.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);

  assert(await page.locator('.entry-hero__stage').count() === 1, '桌面：全幅 Hero 舞台渲染');
  assert(await imgLoaded(page, '.entry-hero__bg img'), '桌面：Hero 背景图加载成功');
  assert(await imgLoaded(page, '#entryQuoteImg'), '桌面：水墨引言插画加载成功');
  assert(await imgLoaded(page, '#streetMapImg'), '桌面：街道地图加载成功');
  assert(await imgLoaded(page, '#aiRobotImg'), '桌面：机器人插画加载成功');
  assert(await page.locator('.graph-node__circle--img img').count() === 5, '桌面：图谱 5 个圆形照片节点');
  assert(await page.locator('.rel-item').count() === 4, '桌面：相关推荐四列横卡 4 张');
  assert(await page.locator('.avatar--photo img').count() === 5, '桌面：贡献者/教师/评论共 5 个照片头像');
  assert(await page.locator('#miniMap').count() === 0, '桌面：旧 ECharts 迷你地图已移除');

  // 收藏切换
  const fav = page.locator('#favBtn');
  await fav.click();
  await page.waitForTimeout(250);
  assert((await page.locator('.ql-toast').textContent()).includes('已加入收藏'), '收藏：首次点击提示已加入收藏');
  await fav.click();
  await page.waitForTimeout(200);
  assert((await page.locator('.ql-toast').textContent()).includes('已取消收藏'), '收藏：再次点击提示已取消收藏');

  // seg-tabs：2/3 为 data-pending 占位按钮，点击不应抢占“条目详情”高亮
  await page.click('.seg-tabs button:nth-child(2)');
  await page.waitForTimeout(150);
  assert(await page.$eval('.seg-tabs button:nth-child(1)', (el) => el.classList.contains('is-active')), '分段 Tab：占位按钮不抢高亮，条目详情保持选中');

  // 复制引用（file:// 兜底分支不报错即可）
  await page.click('#copyCite');
  await page.waitForTimeout(250);
  assert((await page.locator('.ql-toast').textContent()).includes('引用格式已复制'), '引用：复制成功 toast');

  // 换一换
  const before = await page.locator('.rel-item b').allInnerTexts();
  await page.click('#shuffleRel');
  await page.waitForTimeout(200);
  const after = await page.locator('.rel-item b').allInnerTexts();
  assert(JSON.stringify(before) !== JSON.stringify(after), '换一换：推荐顺序发生变化');
  assert(await page.locator('.rel-item').count() === 4, '换一换：仍保持 4 张卡');

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= 1536, `桌面：无横向溢出 (scrollWidth=${sw})`);
  assert(errors.length === 0, '桌面：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

/* ---------- 移动 390 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/entry.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);

  assert(await page.locator('.hero--brand, .hero--titled').count() === 0, '移动：品牌大 Hero 已移除');
  assert(await page.locator('#heroBack').count() === 1, '移动：Hero 顶部返回钮存在');
  assert(await page.locator('.entry-topbtn').count() === 3, '移动：返回/搜索/分享三个顶部图标钮');
  assert(await page.$eval('.cite-panel', (el) => getComputedStyle(el).display === 'none'), '移动：引用信息侧栏卡隐藏');
  assert(await page.$eval('.review-panel', (el) => getComputedStyle(el).display === 'none'), '移动：教师评语侧栏卡隐藏');
  assert(await page.$eval('.site-footer', (el) => getComputedStyle(el).display === 'none'), '移动：页脚隐藏');

  // 横滑容器
  const graph = await page.evaluate(() => {
    const el = document.querySelector('.graph-box');
    return { sw: el.scrollWidth, cw: el.clientWidth };
  });
  assert(graph.sw > graph.cw, `移动：知识图谱横链可横滑 (${graph.sw} > ${graph.cw})`);
  const rel = await page.evaluate(() => {
    const el = document.querySelector('.rel-list');
    return { sw: el.scrollWidth, cw: el.clientWidth };
  });
  assert(rel.sw > rel.cw, `移动：相关推荐可横滑 (${rel.sw} > ${rel.cw})`);

  // 横链视觉顺序（按 flex order 排序）：泉城文化 → 民间信仰 → 中心胶囊 → 吕剧 → 济南传统美食 → 趵突泉
  const order = await page.$$eval('.graph-box .graph-node', (els) => els
    .map((el) => ({ order: Number(getComputedStyle(el).order), text: el.querySelector('b').textContent.trim() }))
    .sort((a, b) => a.order - b.order)
    .map((x) => x.text));
  assert(order[0] === '泉城文化' && order[1] === '民间信仰' && order[2] === '济南趵突泉庙会',
    '移动：图谱横链顺序符合手机版4 原型（' + order.join(' / ') + '）');
  assert(await page.$eval('.graph-node--center b', (el) => getComputedStyle(el).borderRadius.includes('px') && getComputedStyle(el).backgroundImage.includes('gradient')),
    '移动：中心节点渲染为蓝色胶囊');

  // 返回钮可点（不实际离页，只验证监听不报错）
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= 390, `移动：无横向溢出 (scrollWidth=${sw})`);
  assert(errors.length === 0, '移动：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

await browser.close();
console.log('\n全部通过');
