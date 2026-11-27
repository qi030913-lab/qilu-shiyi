// 首页交互冒烟：node _tools/interact.mjs
// 桌面 1536 国风地图视觉探针 + 移动 390 布局探针 + 图层/chip/tab/toast 交互
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
import { fileURLToPath } from 'node:url';

const browser = await chromium.launch();
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };
const shot = (p) => fileURLToPath(new URL('./shots/' + p, import.meta.url));

// 点景界内锚定探针：返回漂出本市行政区多边形的点景名（防“图标飘逸”回归）
const driftProbe = (page, tableName) => page.$eval('#mapChart', (el, table) => {
  const D = window.QL_DATA;
  const narrow = el.clientWidth < 430;
  const polys = {};
  window.SHANDONG_GEO.features.forEach((f) => {
    const g = f.geometry;
    polys[f.properties.name] = g.type === 'MultiPolygon' ? g.coordinates.flat() : g.coordinates;
  });
  const inRing = (x, y, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  const centroidOf = {};
  window.SHANDONG_CENTROIDS.forEach((c) => { centroidOf[c.name] = c.centroid || c.center; });
  return D[table]
    .filter((lm) => !(narrow ? lm.desk === true : lm.desk === false))
    .map((lm) => {
      const [lng, lat] = centroidOf[lm.city]; // 点景固定居中于质心，无偏移字段
      return (polys[lm.city] || []).some((ring) => inRing(lng, lat, ring)) ? null : (lm.name || lm.city);
    })
    .filter(Boolean);
}, tableName);

// 点景居中探针：比对系列实际坐标与城市质心，返回未严格对准正中央的点景名
const centerProbe = (page) => page.$eval('#mapChart', (el) => {
  const centroidOf = {};
  window.SHANDONG_CENTROIDS.forEach((c) => { centroidOf[c.name] = c.centroid || c.center; });
  const data = echarts.getInstanceByDom(el).getOption().series[0].data;
  return data.map((d) => {
    const c = centroidOf[d.city];
    return c && d.value[0] === c[0] && d.value[1] === c[1] ? null : (d.name || d.city);
  }).filter(Boolean);
});

// 装饰系列静音结构探针：所有 scatter/effectScatter 必须 silent，
// 防 image 符号矩形热区（含透明留白）越入市界造成“一次悬停两市高亮”
const silentProbe = (page) => page.$eval('#mapChart', (el) =>
  echarts.getInstanceByDom(el).getOption().series.map((s) => !!s.silent));

// 悬停互斥探针（泰安/济宁双选事故回归守卫）：真实鼠标沿泰安-济宁质心连线落停 7 点，
// 全程不得触发任何系列事件（silent 穿透），每个落停位置至多命中一个 geo 区域。
// 必须用 Playwright 真实鼠标：zrender 不收合成 DOM MouseEvent
async function hoverExclusive(page) {
  await page.$eval('#mapChart', (el) => {
    const chart = echarts.getInstanceByDom(el);
    chart.off('mouseover');
    window.__hoverLog = [];
    chart.on('mouseover', (p) => window.__hoverLog.push({
      kind: p.seriesType ? 'series:' + p.seriesType : 'geo',
      name: p.name || (p.data && p.data.city) || '',
    }));
  });
  const pts = await page.$eval('#mapChart', (el) => {
    const chart = echarts.getInstanceByDom(el);
    const centroidOf = {};
    window.SHANDONG_CENTROIDS.forEach((c) => { centroidOf[c.name] = c.centroid || c.center; });
    const rect = el.getBoundingClientRect();
    const ta = chart.convertToPixel({ geoIndex: 0 }, centroidOf['泰安市']);
    const jn = chart.convertToPixel({ geoIndex: 0 }, centroidOf['济宁市']);
    const out = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      out.push([rect.left + ta[0] + (jn[0] - ta[0]) * t,
                rect.top + ta[1] + (jn[1] - ta[1]) * t]);
    }
    return out;
  });
  const seriesHits = [];
  for (const [x, y] of pts) {
    await page.evaluate(() => { window.__hoverLog.length = 0; });
    await page.mouse.move(x, y); // 直跳落停，不产生跨边界途中事件
    await page.waitForTimeout(80);
    const log = await page.evaluate(() => window.__hoverLog);
    seriesHits.push(...log.filter((h) => h.kind.startsWith('series:')));
    const geoNames = [...new Set(log.filter((h) => h.kind === 'geo').map((h) => h.name))];
    if (geoNames.length > 1) throw new Error('同一落停位置命中多个 geo 区域: ' + geoNames.join('、'));
  }
  return seriesHits;
}

/* ---------- 桌面 1536：山水地图视觉层 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500); // 等点景抠白二次 setOption

  // 舞台远山云海背景
  const cardBg = await page.$eval('.map-card', (el) => getComputedStyle(el).backgroundImage);
  assert(cardBg.includes('map-stage-bg'), '地图卡背景为远山云海山水图');

  // 诗/黄海/罗盘的桌面显隐
  const deskPoem = await page.$eval('.map-card__decor--desk', (el) => getComputedStyle(el).display);
  assert(deskPoem !== 'none', '桌面斜体毛笔诗显示');
  const mobPoem = await page.$eval('.map-card__decor--mobile', (el) => getComputedStyle(el).display);
  assert(mobPoem === 'none', '移动版诗句桌面隐藏');
  const seaCS = await page.$eval('.map-card__sea', (el) => getComputedStyle(el).display);
  assert(seaCS === 'none', '黄海竖排字桌面隐藏');
  const compassCS = await page.$eval('.map-card__compass', (el) => getComputedStyle(el).display);
  assert(compassCS === 'none', '罗盘桌面隐藏（原型桌面无罗盘）');

  // 旧图例已移除，探索按钮为 map.html 真链接
  assert(await page.locator('.map-legend').count() === 0, '旧气泡图例 DOM 已移除');
  const explore = await page.$('.map-explore');
  assert((await explore.getAttribute('href')) === 'map.html', '探索齐鲁地图为 map.html 真链接');
  assert(await explore.getAttribute('data-pending').catch(() => null) === null, '探索按钮不再走 pending toast');

  // ECharts 探针：仅一个 scatter 点景系列，无 bubble/effectScatter
  const probe = await page.$eval('#mapChart', (el) => {
    const o = echarts.getInstanceByDom(el).getOption();
    return {
      series: o.series.map((s) => ({
        type: s.type,
        n: s.data.length,
        symbol: String(s.symbol || (s.data[0] && s.data[0].symbol) || '').slice(0, 48),
      })),
      border: o.geo[0].itemStyle.borderColor,
      labelColor: o.geo[0].label.color,
    };
  });
  assert(probe.series.length === 1, `地图仅一个系列（实际 ${probe.series.length}）`);
  assert(probe.series[0].type === 'scatter' && probe.series[0].n === 7,
    `桌面点景 7 个（实际 ${probe.series[0] && probe.series[0].n}）`);
  assert(probe.series[0].symbol.startsWith('image://') && probe.series[0].symbol.includes('cutouts/'),
    '点景为构建期预抠白透明 PNG（image:// cutouts 相对路径，file:// 直开不回退蓝点）');
  const driftDesk = await driftProbe(page, 'HOME_LANDMARKS');
  assert(driftDesk.length === 0, `桌面点景全部落在本市界内（漂移：${driftDesk.join('、') || '无'}）`);
  const offCenterDesk = await centerProbe(page);
  assert(offCenterDesk.length === 0, `桌面点景全部居中于本市质心（偏离：${offCenterDesk.join('、') || '无'}）`);
  const silentDesk = await silentProbe(page);
  assert(silentDesk.length === 1 && silentDesk.every(Boolean), '点景系列 silent，指针事件穿透给 geo 区域');
  const seriesHitsDesk = await hoverExclusive(page);
  assert(seriesHitsDesk.length === 0,
    `桌面泰安-济宁边界无系列越界命中（误触：${seriesHitsDesk.map((h) => h.kind + ':' + h.name).join('、') || '无'}）`);
  assert(probe.border.includes('185, 138, 72') || probe.border.includes('185,138,72'), '行政边界为茶金色');
  assert(probe.labelColor.toLowerCase() === '#ffffff', '市名为白色');

  // 卫星图层切换：卡片暗色态 + 边界变浅蓝
  await page.click('.map-toggle button[data-layer="satellite"]');
  await page.waitForTimeout(600);
  assert(await page.$eval('.map-card', (el) => el.classList.contains('is-satellite')), '卫星档卡片挂 is-satellite');
  const satBorder = await page.$eval('#mapChart', (el) =>
    echarts.getInstanceByDom(el).getOption().geo[0].itemStyle.borderColor);
  assert(satBorder.toLowerCase() === '#d6e5ef', '卫星档边界变浅蓝');
  await page.screenshot({ path: shot('desktop-satellite.png') });
  // 切回地图档
  await page.click('.map-toggle button[data-layer="map"]');
  await page.waitForTimeout(400);

  // 筛选 chip 单选（页面有两组 chips，作用域收窄到「按供稿」组，避免与另一组 active 串联）
  const supplyGroup = page.locator('.filter-chips', { has: page.locator('.chip', { hasText: '书院' }) });
  await supplyGroup.locator('.chip', { hasText: '书院' }).click();
  assert(await supplyGroup.locator('.chip.is-active').textContent() === '书院', 'chip 单选切换正常');

  // 条目 Tab 切换
  await page.click('#entryTabs button:nth-child(3)');
  assert((await page.textContent('#entryTabs button.is-active')).length > 0, '条目 Tab 切换正常');

  // 待建入口 toast
  await page.click('.cat-card[data-cat="food"]');
  await page.waitForTimeout(400);
  assert((await page.textContent('.ql-toast')).length > 0, '待建入口弹 toast');

  await page.screenshot({ path: shot('desktop-1280.png'), fullPage: true });
  assert(errors.length === 0, '桌面：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

/* ---------- 移动 390：手机版1 原型布局 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);

  // 诗句双档切换
  assert(await page.$eval('.map-card__decor--desk', (el) => getComputedStyle(el).display) === 'none', '移动：桌面斜诗隐藏');
  assert(await page.$eval('.map-card__decor--mobile', (el) => getComputedStyle(el).display) !== 'none', '移动：左上两句诗显示');

  // 深蓝立体罗盘
  const compassBg = await page.$eval('.map-card__compass', (el) => getComputedStyle(el).backgroundImage);
  assert(compassBg.includes('gradient'), '移动罗盘为深蓝立体样式');

  // 黄海竖排
  const sea = await page.$('.map-card__sea');
  assert(await sea.textContent() === '黄海', '黄海文案存在');
  assert((await sea.evaluate((el) => getComputedStyle(el).writingMode)) === 'vertical-rl', '黄海为竖排');

  // 探索 pill 显示且为真链接；图层切换器移动隐藏
  const exploreCS = await page.$eval('.map-explore', (el) => getComputedStyle(el).display);
  assert(exploreCS !== 'none', '移动探索齐鲁地图 pill 显示');
  assert(await page.$eval('.map-explore', (el) => el.getAttribute('href')) === 'map.html', '移动探索 pill 链接 map.html');
  assert(await page.$eval('.map-toggle', (el) => getComputedStyle(el).display) === 'none', '移动图层切换器隐藏');

  // 移动点景 10 个（12 组去掉 2 个 desk-only）
  const n = await page.$eval('#mapChart', (el) =>
    echarts.getInstanceByDom(el).getOption().series[0].data.length);
  assert(n === 10, `移动点景 10 个（实际 ${n}）`);
  const driftMobile = await driftProbe(page, 'HOME_LANDMARKS');
  assert(driftMobile.length === 0, `移动点景全部落在本市界内（漂移：${driftMobile.join('、') || '无'}）`);
  const offCenterMobile = await centerProbe(page);
  assert(offCenterMobile.length === 0, `移动点景全部居中于本市质心（偏离：${offCenterMobile.join('、') || '无'}）`);
  const silentMobile = await silentProbe(page);
  assert(silentMobile.every(Boolean), '移动：点景系列 silent，悬停只归 geo 区域');
  const seriesHitsMobile = await hoverExclusive(page);
  assert(seriesHitsMobile.length === 0,
    `移动泰安-济宁边界无系列越界命中（误触：${seriesHitsMobile.map((h) => h.kind + ':' + h.name).join('、') || '无'}）`);

  // 探索 pill 点击跳 map.html（DOM 跳转校验，不真导航）
  assert(await page.$eval('.map-explore', (el) => el.tagName) === 'A', '探索 pill 为锚点元素');

  // 五视口横向溢出（与 patrol 同口径）
  for (const w of [1536, 1280, 860, 768, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(350);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    assert(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
  }

  assert(errors.length === 0, '移动：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

await browser.close();
console.log('\n全部通过');
