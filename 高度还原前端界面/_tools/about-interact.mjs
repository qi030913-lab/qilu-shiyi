// 关于我们页交互冒烟：node _tools/about-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };
const imgLoaded = (page, sel) => page.$eval(sel, (el) => el.complete && el.naturalWidth > 0).catch(() => false);
const display = (page, sel) => page.$eval(sel, (el) => getComputedStyle(el).display);

/* ---------- 桌面 1536（对照原型 齐鲁拾遗5.jpg） ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/about.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  // 1. 平台介绍
  const introText = await page.textContent('#introText');
  assert(introText.includes('乡土活态文化数字中枢'), '桌面：平台介绍正文渲染');
  const tags = await page.textContent('#introTags');
  ['收集', '整理', '连接', '传承', '创造'].forEach((t) => assert(tags.includes(t), `桌面：介绍标签含「${t}」`));
  assert((await page.locator('#introBrush .brush').count()) === 1, '桌面：介绍区毛笔金句渲染');
  assert((await page.locator('#introBrush br').count()) === 1, '桌面：介绍金句拆为原型两行');

  // 2. 平台定位 / 三理念
  assert(await page.locator('.position-item').count() === 4, '桌面：平台定位 4 项');
  assert(await page.locator('.mode-circle').count() === 3, '桌面：三理念 3 个水彩圆');
  const modeNames = await page.locator('.mode-circle b').allTextContents();
  assert(modeNames.join('|') === '人工智能|在地化|共建式', '桌面：三理念名称与顺序');

  // 3. 三横幅真图（介绍/三理念/共建）
  const banners = await page.$$eval('.about-ink', (els) =>
    els.map((el) => getComputedStyle(el, '::before').backgroundImage));
  assert(banners.length === 3 && banners.every((b) => b.includes('about-banner')),
    '桌面：三张水墨/校园横幅背景图就位（' + banners.map((b) => b.match(/about-banner[\w-]*/)?.[0]).join('/') + '）');

  // 4. 平台价值四图（原型素材映射）
  assert(await page.locator('.value-item').count() === 4, '桌面：平台价值 4 宫格');
  const valueImgs = await page.$$eval('.value-item img', (els) => els.map((el) => el.getAttribute('src')));
  assert(valueImgs.join('|') === [
    'assets/img/extras/landmark-red-pavilion.jpeg',
    'assets/img/extras/value-graduation.jpeg',
    'assets/img/entries/entry-yimeng-village.jpeg',
    'assets/img/extras/value-pottery.jpeg',
  ].join('|'), '桌面：价值四图为金亭/学士帽/石村/黑陶');
  assert(await imgLoaded(page, '.value-item img'), '桌面：价值配图加载成功');

  // 5. 技术方案四层 5/3/4/4
  assert(await page.locator('.tech-layer').count() === 4, '桌面：技术方案 4 层');
  const cellCounts = await page.locator('.tech-layer').evaluateAll((els) =>
    els.map((el) => el.querySelectorAll('.tech-cell').length));
  assert(JSON.stringify(cellCounts) === JSON.stringify([5, 3, 4, 4]), `桌面：每层单元数 5/3/4/4（实际 ${cellCounts.join('/')}）`);

  // 6. 共建模式
  assert(await page.locator('.partner-card').count() === 2, '桌面：共建双方 2 张学院卡');
  assert(await page.locator('.partner-card li').count() === 8, '桌面：两学院共 8 条共建要点');

  // 7. 三年规划：双行圆徽章（第N年 + 库/链/产出）、12 check、9 指标
  assert(await page.locator('.road-year').count() === 3, '桌面：三年规划 3 个年份块');
  const glyphB = await page.locator('.road-glyph b').allTextContents();
  assert(glyphB.join('|') === '库|链|产出', '桌面：圆徽章大字 库/链/产出');
  const glyphSmall = await page.locator('.road-glyph small').allTextContents();
  assert(glyphSmall.join('|') === '第1年|第2年|第3年', '桌面：圆徽章小字 第1/2/3年');
  assert(await page.locator('.road-year__checks--d li').count() === 12, '桌面：桌面清单三年共 12 条勾选任务');
  assert(await page.locator('.road-year__checks--m li').count() === 9, '桌面：移动短清单 DOM 共 9 条（仅移动版显示）');
  assert(await page.locator('.road-stat').count() === 9, '桌面：三年共 9 项指标');
  assert(await display(page, '.roadmap-aside') === 'block', '桌面：竖排装饰文案显示');

  // 8. 副标题桌面/移动双文案（sub-desk 堆叠 / panel__sub-m 侧置）
  assert(await display(page, '.about-roadmap .sub-desk') !== 'none', '桌面：规划桌面副标题显示');
  assert(await display(page, '.about-roadmap .panel__sub-m') === 'none', '桌面：规划移动副标题隐藏');

  // 9. 图标注入无遗漏
  assert(await page.locator('[data-icon]:not([data-icon-done])').count() === 0, '桌面：所有 data-icon 完成 SVG 注入');

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= 1536, `桌面：无横向溢出 (scrollWidth=${sw})`);
  assert(errors.length === 0, '桌面：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

/* ---------- 移动 390（对照原型 手机版7.jpg 独立重排） ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/about.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const rowOf = async (sel) => Math.round((await (await page.$(sel)).boundingBox()).y);

  // 全宽卡：介绍 / 定位 / 三理念 / 共建 / 规划
  for (const sel of ['.about-card--intro', '.about-card--position', '.about-card--mode', '.about-card--partner', '.about-roadmap']) {
    const w = await page.$eval(sel, (el) => Math.round(el.getBoundingClientRect().width));
    assert(w >= 340, `移动：${sel} 通栏（宽 ${w}px）`);
  }

  // 手机版7 原型：平台价值（左）与技术方案（右）同排半宽两栏
  for (const sel of ['.about-card--value', '.about-card--tech']) {
    const w = await page.$eval(sel, (el) => Math.round(el.getBoundingClientRect().width));
    assert(w < 250, `移动：${sel} 半宽（宽 ${w}px）`);
  }
  const valueY = await rowOf('.about-card--value');
  const techY = await rowOf('.about-card--tech');
  const partnerY = await rowOf('.about-card--partner');
  assert(Math.abs(valueY - techY) < 2, `移动：价值/技术同排（y=${valueY}/${techY}）`);
  assert(partnerY > techY, `移动：共建排在价值/技术下一行（y=${partnerY} > ${techY}）`);

  // 技术方案：仅原型 6 格、3 列×2 行、云计算居首
  const keep = await page.locator('.tech-cell.js-tech-keep');
  assert(await keep.count() === 6, '移动：技术方案保留原型 6 格');
  const hiddenCells = await page.$$eval('.tech-cell:not(.js-tech-keep)', (els) =>
    els.every((el) => getComputedStyle(el).display === 'none'));
  assert(hiddenCells, '移动：其余 10 个技术格隐藏');
  const techCols = await page.$eval('.tech-layers', (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert(techCols === 3, `移动：技术格 3 列网格（实际 ${techCols} 列）`);
  // 6 格分两行：先按 y 归行，行内按 x 排序（只按 x 会把两行同列的格混排）
  const techRows = await page.$$eval('.tech-cell.js-tech-keep', (els) => {
    const items = els.map((el) => ({
      name: el.querySelector('b').textContent,
      x: Math.round(el.getBoundingClientRect().left),
      y: Math.round(el.getBoundingClientRect().top),
    }));
    const rows = [];
    [...new Set(items.map((i) => i.y))].sort((a, b) => a - b).forEach((y) => {
      rows.push(items.filter((i) => i.y === y).sort((a, b) => a.x - b.x).map((i) => i.name));
    });
    return rows;
  });
  assert(techRows.length === 2 && techRows[0].length === 3 && techRows[1].length === 3,
    '移动：技术格 3 列×2 行布局（实际 ' + techRows.length + ' 行）');
  assert(techRows[0].join('|') === '云计算与存储|多模态内容识别|知识图谱',
    '移动：技术格首行顺序 云计算/多模态/知识图谱（' + techRows[0].join('·') + '）');
  assert(techRows[1].join('|') === '用户共建|数据安全|开放API',
    '移动：技术格次行顺序 用户共建/数据安全/开放API（' + techRows[1].join('·') + '）');

  // 共建双方横排 + 叉号（手机版7 原型：左卡 × 右卡 三轨道）
  const partnerGrid = await page.$eval('.partner-box', (el) => getComputedStyle(el).gridTemplateColumns);
  assert(partnerGrid.split(' ').length === 3, `移动：共建卡横排三轨道（实际 ${partnerGrid.split(' ').length}）`);

  // 三年规划：横向 3 列时间线、统计块隐藏、每列 3 条 check
  const flowCols = await page.$eval('.roadmap-flow', (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  assert(flowCols === 5, `移动：时间线横向三列（5 轨道，实际 ${flowCols}）`);
  assert(await display(page, '.road-year__stats') === 'none', '移动：规划指标块隐藏（原型移动版无）');
  // 桌面清单 --d 整组隐藏（父 ul display:none 不改子 li 的 computed display，故直接对 --m 计数）
  assert(await display(page, '.road-year__checks--d') === 'none', '移动：桌面长清单整组隐藏');
  const checksPerYear = await page.$$eval('.road-year', (els) =>
    els.map((el) => el.querySelectorAll('.road-year__checks--m li').length));
  assert(checksPerYear.join('/') === '3/3/3', '移动：移动短清单每年 3 条 check（实际 ' + checksPerYear.join('/') + '）');
  assert(await display(page, '.roadmap-aside') === 'none', '移动：竖排装饰文案隐藏');

  // 双文案切换（sub-desk 堆叠 / panel__sub-m 侧置）
  assert(await display(page, '.about-roadmap .panel__sub-m') !== 'none', '移动：规划移动副标题“让齐鲁文化走向更远的未来”显示');
  assert(await display(page, '.about-roadmap .sub-desk') === 'none', '移动：规划桌面副标题隐藏');

  // 移动版仅介绍/三理念保留水墨横幅，共建校园横幅按手机版7 原型隐藏
  const bannerStates = await page.$$eval('.about-ink', (els) =>
    els.map((el) => ({ display: getComputedStyle(el).display, img: getComputedStyle(el, '::before').backgroundImage })));
  const visibleBanners = bannerStates.filter((b) => b.display !== 'none');
  assert(visibleBanners.length === 2 && visibleBanners.every((b) => b.img.includes('about-banner')),
    '移动：介绍/三理念两张横幅保留（实际可见 ' + visibleBanners.length + '）');
  assert(await display(page, '.about-ink--campus') === 'none', '移动：共建校园横幅隐藏');
  assert(await imgLoaded(page, '.value-item img'), '移动：价值配图加载成功');

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= 390, `移动：无横向溢出 (scrollWidth=${sw})`);
  assert(errors.length === 0, '移动：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

/* ---------- 多视口横向溢出巡检 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/about.html', { waitUntil: 'networkidle' });
  for (const w of [1536, 1280, 860, 768, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    assert(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
  }
  assert(errors.length === 0, '巡检：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

await browser.close();
console.log('\n全部通过');
