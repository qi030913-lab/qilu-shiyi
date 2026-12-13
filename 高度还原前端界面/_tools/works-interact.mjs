// 学生成果页交互冒烟：node _tools/works-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };
const imgLoaded = (page, sel) => page.$eval(sel, (el) => el.complete && el.naturalWidth > 0).catch(() => false);

/* ---------- 移动 390（对照手机版6.jpg） ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/works.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  // Hero：移动显示毛笔“学生成果”命名 Hero，品牌 Hero 与桌面页头隐藏
  assert(await page.$eval('.hero--titled', (el) => getComputedStyle(el).display !== 'none'), '移动：毛笔“学生成果”命名 Hero 可见');
  assert(await page.$eval('.hero--brand', (el) => getComputedStyle(el).display === 'none'), '移动：品牌 Hero 隐藏');
  assert(await page.$eval('.works-head', (el) => getComputedStyle(el).display === 'none'), '移动：桌面页头隐藏');
  assert((await page.textContent('.hero--titled .hero__title')).includes('学生成果'), '移动：Hero 标题为学生成果');

  // 六指标横卡 3×2
  assert(await page.locator('.stat-card').count() === 6, '移动：6 张指标卡');
  const statDir = await page.$eval('.stat-card', (el) => getComputedStyle(el).flexDirection);
  assert(statDir === 'row', `移动：指标卡为横向布局（${statDir}）`);

  // 发布横幅：机器人插画 + 全文案按钮
  const banner = await page.$eval('.publish-banner', (el) => {
    const r = el.getBoundingClientRect();
    return { display: getComputedStyle(el).display, w: r.width, h: r.height };
  });
  assert(banner.display === 'flex' && banner.h > 40 && banner.w > 300, `移动：发布横幅可见（${Math.round(banner.w)}×${Math.round(banner.h)}）`);
  assert(await imgLoaded(page, '.publish-banner__bot'), '移动：横幅机器人插画加载成功');
  const btnText = await page.textContent('.publish-banner__btn');
  assert(btnText.includes('我要发布作品'), '移动：发布按钮文案完整不截断');

  // 分段 Tab 移动隐藏，作品大卡横滑
  assert(await page.$eval('#workTabs', (el) => getComputedStyle(el).display === 'none'), '移动：作品分段 Tab 隐藏（原型无 Tab）');
  assert(await page.locator('.work-card').count() === 6, '移动：6 件作品全部渲染供横滑');
  const grid = await page.$eval('.work-grid', (el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
  assert(grid.sw > grid.cw, `移动：作品卡可横滑（${grid.sw} > ${grid.cw}）`);

  // 前三卡严格对齐原型：图文（朱砂）/视频（蓝）/AI创作（橙）
  const cards = await page.$$eval('.work-card', (els) => els.slice(0, 3).map((el) => {
    const courseEl = el.querySelector('.work-card__course');
    return {
      title: el.querySelector('.work-card__title').textContent.trim(),
      badge: el.querySelector('.work-badge').textContent.trim(),
      tone: el.querySelector('.work-badge').dataset.tone,
      school: el.querySelector('.work-card__school').textContent.trim(),
      courseHidden: !courseEl || getComputedStyle(courseEl).display === 'none',
    };
  }));
  assert(cards[0].title.includes('济南的花灯与庙会') && cards[0].badge === '图文作品' && cards[0].tone === 'cinnabar',
    '移动：卡1 花灯庙会 / 图文作品 / 朱砂');
  assert(cards[1].title.includes('海的传承') && cards[1].badge === '视频作品' && cards[1].tone === 'primary',
    '移动：卡2 长岛渔民 / 视频作品 / 蓝');
  assert(cards[2].title.includes('云端上的石窟') && cards[2].badge === 'AI创作' && cards[2].tone === 'ochre',
    '移动：卡3 云端石窟 / AI创作 / 橙');
  assert(cards.every((c) => c.school && c.courseHidden), '移动：卡内只留学校、隐藏课程名');

  // 真人头像：6 作品卡 + 6 关系网节点（lazy 图主动转 eager 并等待解码）
  assert(await page.locator('.avatar--photo img').count() === 12, '移动：12 个真人照片头像');
  await page.$$eval('.avatar--photo img', (els) => Promise.all(els.map((el) => {
    el.loading = 'eager';
    return el.decode().catch(() => {});
  })));
  await page.waitForTimeout(300);
  const avatarOk = await page.$$eval('.avatar--photo img', (els) => els.every((el) => el.complete && el.naturalWidth > 0));
  assert(avatarOk, '移动：全部头像图片加载成功');

  // 双列布局：地图与成长曲线同行、课程与关系网同行
  const rowOf = async (sel) => (await page.$(sel)).boundingBox().then((r) => Math.round(r.y));
  const mapY = await rowOf('.panel--map');
  const growthY = await rowOf('.panel--growth');
  const courseY = await rowOf('.panel--course');
  const networkY = await rowOf('.panel--network');
  assert(Math.abs(mapY - growthY) < 8, `移动：地图与成长曲线同一行（y=${mapY}/${growthY}）`);
  assert(Math.abs(courseY - networkY) < 8, `移动：课程环图与关系网同一行（y=${courseY}/${networkY}）`);
  assert(growthY > mapY - 1 && courseY > growthY, '移动：面板顺序 地图/成长 → 课程/关系网');

  // 关系网移动形态：hub 胶囊 + 纵向节点
  assert(await page.$eval('.net-hub', (el) => getComputedStyle(el).position === 'static'), '移动：关系网 hub 转为流内胶囊');
  assert(await page.locator('.net-node').count() === 6, '移动：关系网 6 个合作节点');

  // 页脚隐藏、无横向溢出、零 error
  assert(await page.$eval('.site-footer', (el) => getComputedStyle(el).display === 'none'), '移动：页脚隐藏');
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= 390, `移动：无横向溢出 (scrollWidth=${sw})`);
  assert(errors.length === 0, '移动：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

/* ---------- 桌面 1536（严格对照桌面原型1：品牌 Hero + 页头发布入口） ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/works.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  // 桌面：品牌 Hero 可见、命名 Hero 隐藏；白色页头承载面包屑/标题/发布钮
  assert(await page.$eval('.hero--brand', (el) => getComputedStyle(el).display !== 'none'), '桌面：品牌 Hero 可见');
  assert(await page.$eval('.hero--titled', (el) => getComputedStyle(el).display === 'none'), '桌面：命名 Hero 隐藏');
  assert(await page.$eval('.works-head', (el) => getComputedStyle(el).display === 'block'), '桌面：works 页头可见');
  assert(await page.locator('.works-head .breadcrumb').count() === 1, '桌面：页头面包屑渲染');
  assert(await page.locator('.works-head__btn').count() === 1, '桌面：页头我要发布作品按钮存在');
  assert(await page.$eval('#workTabs', (el) => getComputedStyle(el).display !== 'none'), '桌面：作品分段 Tab 可见');
  assert(await page.locator('#workTabs button').count() === 5, '桌面：5 个作品类型 Tab');
  assert(await page.$eval('#workTabs button.is-active', (el) => el.dataset.key) === 'all', '桌面：默认选中“全部”');

  // Tab 过滤：视频 1 件
  await page.click('#workTabs button[data-key="video"]');
  await page.waitForTimeout(300);
  assert(await page.locator('.work-card').count() === 1, '桌面：视频 Tab 过滤为 1 件');
  assert((await page.textContent('.work-card__title')).includes('海的传承'), '桌面：视频作品为长岛渔民');
  // 音频无作品 → 空态
  await page.click('#workTabs button[data-key="audio"]');
  await page.waitForTimeout(300);
  assert(await page.locator('.work-card').count() === 0, '桌面：音频 Tab 无作品时卡片清空');
  assert(await page.$eval('#workEmpty', (el) => !el.hidden), '桌面：显示征集中空态');
  await page.click('#workTabs button[data-key="all"]');
  await page.waitForTimeout(300);
  assert(await page.locator('.work-card').count() === 6, '桌面：切回全部恢复 6 件');

  // 桌面原型无机器人横幅，发布入口在页头；横幅仅移动显示
  assert(await page.$eval('.publish-banner', (el) => getComputedStyle(el).display === 'none'), '桌面：机器人发布横幅隐藏');

  // ECharts 三图
  const canvases = await page.locator('.works-map canvas, .course-chart canvas, .growth-chart canvas').count();
  assert(canvases >= 3, `桌面：三个 ECharts 图表均渲染（canvas=${canvases}）`);

  // 课程图例 6 行且百分比合计 100
  assert(await page.locator('#courseLegend li').count() === 6, '桌面：课程来源图例 6 项');
  const pct = await page.$$eval('#courseLegend small', (els) => els.map((e) => parseInt(e.textContent, 10)));
  assert(pct.reduce((a, b) => a + b, 0) === 100, `桌面：百分比合计 100%（${pct.join(',')}）`);

  // 关系网
  assert(await page.locator('.net-hub').count() === 1, '桌面：关系网中心节点存在');
  assert(await page.locator('.net-node').count() === 6, '桌面：关系网 6 个合作节点');
  const times = await page.$$eval('.net-node small', (els) => els.map((e) => e.textContent));
  assert(times.includes('15次合作'), '桌面：含泰山文化 15 次合作');

  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= 1536, `桌面：无横向溢出 (scrollWidth=${sw})`);
  assert(errors.length === 0, '桌面：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

/* ---------- 多视口横向溢出巡检 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/works.html', { waitUntil: 'networkidle' });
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
