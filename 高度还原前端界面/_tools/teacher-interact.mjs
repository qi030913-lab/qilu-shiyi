// 教师策展工作台交互冒烟：node _tools/teacher-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };
const imgLoaded = (page, sel) => page.$eval(sel, (el) => el.complete && el.naturalWidth > 0).catch(() => false);
const display = (page, sel) => page.$eval(sel, (el) => getComputedStyle(el).display);
const tap = (page, sel) => page.$eval(sel, (el) => el.click());

/* ---------- 移动 390（对照手机版5.jpg 独立重排） ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/teacher.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  // Hero 矮化为山水底，品牌文案隐藏
  assert(await page.locator('.hero--teacher').count() === 1, '移动：Hero 带 teacher 修饰类');
  assert(await page.$eval('.hero--teacher .hero__inner', (el) => getComputedStyle(el).display) === 'none',
    '移动：Hero 品牌文案隐藏，仅留山水底');

  // 身份卡上叠：照片头像 / ★教师 / 斜诗 / 山亭
  assert(await display(page, '.teacher-profile') === 'flex', '移动：教师身份卡显示并上叠 Hero');
  assert(await imgLoaded(page, '.teacher-profile__avatar--img'), '移动：教师照片头像加载成功');
  assert((await page.textContent('.teacher-badge')).includes('教师'), '移动：★教师徽章');
  assert(await page.locator('.teacher-profile__poem p').count() === 4, '移动：身份区四句斜诗');
  assert(await display(page, '.teacher-profile__poem') === 'block', '移动：斜诗可见');
  assert(await display(page, '.teacher-profile__pavilion') === 'block', '移动：山亭小景可见');

  // 手机版5 原型：6 个彩色功能入口同屏一行（不再横滑），短文案 mdesc 生效，第 3 卡带 24 角标
  assert(await page.locator('.func-card').count() === 6, '移动：6 个功能入口（含班级管理）');
  const allVisible = await page.$$eval('.func-card', (els) => els.every((e) => getComputedStyle(e).display !== 'none'));
  assert(allVisible, '移动：6 张功能卡全部可见');
  const fg = await page.$$eval('.func-card', (els) => {
    const viewport = window.innerWidth;
    return els.map((el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right) }; })
      .every((r) => r.left >= 0 && r.right <= viewport + 1);
  });
  assert(fg, '移动：6 张功能卡完整落入视口（原型手机5 同屏一行）');
  const mdescVisible = await page.$eval('.func-card__mdesc', (el) => getComputedStyle(el).display) !== 'none';
  const descHidden = await page.$eval('.func-card__txt > small', (el) => getComputedStyle(el).display) === 'none';
  assert(mdescVisible && descHidden, '移动：功能卡使用原型短文案，桌面长文案隐藏');
  assert((await page.textContent('.func-card:nth-child(3) .func-card__badge')).trim() === '24', '移动：审核学生贡献带 24 角标');

  // 我的策展专题：移动头显示、桌面 Tab 头隐藏、横滑卡
  assert(await display(page, '.panel--topic .panel__m-head') === 'flex', '移动：“我的策展专题”移动头显示');
  assert(await page.$eval('.panel--topic .panel__head--tabs', (el) => getComputedStyle(el).display) === 'none',
    '移动：策展专题桌面 Tab 头隐藏');
  assert(await page.locator('.topic-card').count() === 4, '移动：4 张策展专题卡供横滑');
  const tg = await page.$eval('.topic-grid', (el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
  assert(tg.sw > tg.cw, '移动：策展专题卡可横滑');

  // 审核队列与认领任务双列同行
  const rowOf = async (sel) => Math.round((await (await page.$(sel)).boundingBox()).y);
  const reviewY = await rowOf('.panel--review');
  const claimY = await rowOf('.panel--claim');
  assert(Math.abs(reviewY - claimY) < 8, `移动：审核队列与认领任务同一行（y=${reviewY}/${claimY}）`);
  const pickY = await rowOf('.panel--pick');
  const aiY = await rowOf('.teacher-ai');
  assert(Math.abs(pickY - aiY) < 8, `移动：精选条目与 AI 横幅同一行（y=${pickY}/${aiY}）`);
  assert(claimY > reviewY - 1 && pickY > claimY, '移动：面板顺序 审核/认领 → 精选/AI');

  // 审核队列：24 徽章、3 行、无“全部”Tab、分类行隐藏、状态 pill + 箭头
  assert((await page.textContent('.panel--review .panel__m-badge')).trim() === '24', '移动：审核队列标题带 24 红章');
  assert(await page.locator('#reviewTable .review-row:not(.review-row--head)').count() === 3, '移动：待审核 3 行');
  assert(await page.$eval('#reviewTabs button[data-key="all"]', (el) => getComputedStyle(el).display) === 'none',
    '移动：审核“全部”Tab 隐藏（原型仅 3 Tab）');
  assert(await page.$eval('.review-entry > small:first-of-type', (el) => getComputedStyle(el).display) === 'none',
    '移动：审核行分类小字隐藏');
  assert(await page.locator('.review-row .status-pill').count() === 3, '移动：3 个状态 pill');
  assert(await page.locator('.review-row__chevron svg').count() === 3, '移动：3 个行尾箭头');

  // 认领任务：移动标题、3 行、N人上限同行无竖排
  assert((await page.textContent('.panel--claim .panel__m-head h2')).includes('条目认领任务'), '移动：认领面板移动标题');
  assert(await page.locator('.claim-row').count() === 3, '移动：3 条认领任务');
  const limits = await page.$$eval('.claim-row__limit', (els) => els.map((e) => e.textContent.trim()));
  assert(limits.join(',') === '30人上限,25人上限,40人上限', `移动：人数上限正确（${limits.join('/')}）`);
  const noVertical = await page.$$eval('.claim-row__txt small', (els) =>
    els.every((el) => el.scrollWidth <= el.clientWidth + 1));
  assert(noVertical, '移动：认领 meta 行无逐字竖排/溢出');

  // 精选条目 + AI 横幅
  assert(await display(page, '.panel--pick .panel__m-head') === 'flex', '移动：精选条目移动头显示');
  assert(await page.$eval('.panel--pick .panel__head--tabs', (el) => getComputedStyle(el).display) === 'none',
    '移动：精选桌面 Tab 头隐藏');
  assert(await display(page, '.teacher-ai') === 'flex', '移动：AI 助手横幅显示');
  assert((await page.textContent('.teacher-ai__quote')).includes('在课堂中生生不息'), '移动：AI 横幅金句');
  assert(await imgLoaded(page, '.teacher-ai__bot'), '移动：AI 横幅机器人插画加载成功');
  assert((await page.textContent('.teacher-ai__btn')).includes('AI 助手'), '移动：AI 助手按钮');

  // 快捷操作移动隐藏
  assert(await display(page, '.panel--quick') === 'none', '移动：快捷操作面板隐藏（原型无此区）');

  // 教学数据看板：四格同一行
  const cells = await page.$$eval('.m-board-cell', (els) => els.map((el) => Math.round(el.getBoundingClientRect().y)));
  assert(cells.length === 4 && cells.every((y) => Math.abs(y - cells[0]) < 6), `移动：看板四格同一行（y=${cells.join('/')}）`);
  assert(await page.locator('#mobileRingChart canvas').count() === 1, '移动：参与情况环图 canvas 渲染');
  assert(await page.locator('#classTop li').count() === 5, '移动：班级 TOP5 渲染');
  assert(await page.locator('#mobileOutput li').count() === 2 && await page.locator('#mobileInteract li').count() === 2,
    '移动：内容产出/互动数据各 2 项');

  // 页脚隐藏、TabBar 教师态 5 项
  assert(await display(page, '.site-footer') === 'none', '移动：页脚隐藏');
  assert(await page.locator('.tabbar a').count() === 5, '移动：TabBar 5 个入口');
  const tabLabels = await page.$$eval('.tabbar a', (els) => els.map((e) => e.textContent.trim()));
  assert(tabLabels[1] === '教师工作台' && tabLabels.includes('地图') && tabLabels.includes('条目') && !tabLabels.includes('AI助手'),
    `移动：TabBar 为 首页/教师工作台/地图/条目/我的（${tabLabels.join('|')}）`);
  assert(await page.locator('.tabbar a.is-active').count() === 1, '移动：TabBar 当前项高亮');

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= 390, `移动：无横向溢出 (scrollWidth=${sw})`);
  assert(errors.length === 0, '移动：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

/* ---------- 桌面 1536（无桌面原型，沿用全站语言，防回归） ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/teacher.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  const rows = () => page.locator('#reviewTable .review-row:not(.review-row--head)').count();

  // 侧栏
  assert(await page.locator('#teacherMenu a').count() === 8, '桌面：侧栏 8 个菜单项');
  assert(await page.locator('#teacherMenu a.is-active').count() === 1, '桌面：教师策展菜单高亮');
  assert((await page.textContent('.side-badge')).trim() === '3', '桌面：消息中心 badge=3');

  // 移动专属构件桌面全部隐藏
  assert(await display(page, '.teacher-profile') === 'none', '桌面：移动身份卡隐藏');
  assert(await page.$eval('.panel__m-head', (el) => getComputedStyle(el).display) === 'none', '桌面：移动面板头隐藏');
  assert(await display(page, '.teacher-ai') === 'none', '桌面：AI 横幅隐藏');
  assert(await display(page, '.panel--quick') !== 'none', '桌面：快捷操作面板保留');
  const mdescHidden = await page.$eval('.func-card__mdesc', (el) => getComputedStyle(el).display) === 'none';
  assert(mdescHidden, '桌面：移动短文案 mdesc 隐藏');

  // 功能卡：DOM 6 张，可见 5 张
  assert(await page.locator('.func-card').count() === 6, '桌面：功能卡 DOM 共 6 张');
  assert(await display(page, '.func-card--mobile') === 'none', '桌面：班级管理移动专属卡隐藏');

  // 专题 / 精选
  assert(await page.locator('.topic-card').count() === 4, '桌面：4 个策展专题');
  assert(await page.locator('.pick-card').count() === 4, '桌面：4 个精选条目');

  // 审核 Tab 过滤
  assert(await rows() === 3, '桌面：默认待审核 3 行');
  await tap(page, '#reviewTabs button[data-key="published"]');
  await page.waitForTimeout(250);
  assert(await rows() === 1, '桌面：已发布过滤为 1 行');
  await tap(page, '#reviewTabs button[data-key="pick"]');
  await page.waitForTimeout(250);
  assert(await rows() === 1, '桌面：已精选过滤为 1 行');
  await tap(page, '#reviewTabs button[data-key="all"]');
  await page.waitForTimeout(250);
  assert(await rows() === 5, '桌面：全部为 5 行');
  await tap(page, '#reviewTabs button[data-key="review"]');
  await page.waitForTimeout(250);

  // 认领 / 快捷
  assert(await page.locator('.claim-row').count() === 3, '桌面：3 条认领任务');
  assert(await page.locator('.quick-card').count() === 4, '桌面：4 个快捷操作');
  const joinShown = await page.$eval('.claim-row__join', (el) => getComputedStyle(el).display) !== 'none';
  const limitHidden = await page.$eval('.claim-row__limit', (el) => getComputedStyle(el).display) === 'none';
  assert(joinShown && limitHidden, '桌面：认领行显示完整人数文案、移动 limit 隐藏');

  // 看板
  assert(await display(page, '.board--desktop') !== 'none', '桌面：桌面看板可见');
  assert(await display(page, '.board--mobile') === 'none', '桌面：移动看板隐藏');
  const canvas = await page.locator('.board--desktop canvas').count();
  assert(canvas === 4, `桌面：4 个图表 canvas（实际 ${canvas}）`);
  assert(await page.locator('#wordCloud span').count() === 16, '桌面：词云 16 词');
  assert(await page.locator('#watchList li').count() === 5, '桌面：关注名单 5 人');

  // 专题 Tab toast
  await tap(page, '#topicTabs button[data-key="我创建的"]');
  await page.waitForTimeout(300);
  assert(await page.locator('.ql-toast').count() >= 1, '桌面：未建数据 Tab 触发 toast');

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= 1536, `桌面：无横向溢出 (scrollWidth=${sw})`);
  assert(errors.length === 0, '桌面：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

/* ---------- 多视口横向溢出 + error 巡检 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/teacher.html', { waitUntil: 'networkidle' });
  for (const w of [1536, 1280, 860, 768, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(450);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    assert(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
  }
  assert(errors.length === 0, '巡检：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

await browser.close();
console.log('\n全部通过');
