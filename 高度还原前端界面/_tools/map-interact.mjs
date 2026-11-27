// 文化地图页交互冒烟：node _tools/map-interact.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const assert = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };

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

/* ---------- 桌面 1536：国风视觉层探针 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/map.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1400); // 等点景抠白二次 setOption

  // 舞台远山云海背景
  const stageBg = await page.$eval('.map-stage', (el) => getComputedStyle(el, '::before').backgroundImage);
  assert(stageBg.includes('map-stage-bg'), '舞台背景为远山云海山水图');

  // 黄海竖排毛笔字
  const sea = await page.$('.map-sea-label');
  assert(await sea.textContent() === '黄海', '黄海竖排文案存在');
  const seaCS = await sea.evaluate((el) => getComputedStyle(el).writingMode);
  assert(seaCS === 'vertical-rl', '黄海字为竖排（vertical-rl）');

  // 深蓝罗盘
  const compassBg = await page.$eval('.map-compass', (el) => getComputedStyle(el).backgroundImage);
  assert(compassBg.includes('gradient'), '指北针为深蓝立体罗盘');

  // ECharts 三系列：点景 7 / 空心环 15 / 选中 pin 1
  const probe = await page.$eval('#mapChart', (el) => {
    const c = echarts.getInstanceByDom(el);
    const o = c.getOption();
    return o.series.map((s) => ({
      type: s.type,
      n: s.data.length,
      symbol: String(s.symbol || (s.data[0] && s.data[0].symbol) || '').slice(0, 48),
    }));
  });
  assert(probe.length === 3, `地图含三个 scatter 系列（实际 ${probe.length}）`);
  assert(probe[0].n === 6, `点景插画 6 个（选中城市让位 pin，实际 ${probe[0].n}）`);
  assert(probe[0].symbol.startsWith('image://') && probe[0].symbol.includes('cutouts/'),
    '点景为构建期预抠白透明 PNG（image:// cutouts 相对路径，file:// 直开不回退蓝点）');
  const driftDesk = await driftProbe(page, 'MAP_LANDMARKS');
  assert(driftDesk.length === 0, `桌面点景全部落在本市界内（漂移：${driftDesk.join('、') || '无'}）`);
  const offCenterDesk = await centerProbe(page);
  assert(offCenterDesk.length === 0, `桌面点景全部居中于本市质心（偏离：${offCenterDesk.join('、') || '无'}）`);
  assert(probe[1].n === 9, `空心圆环覆盖 9 个无点景城市（实际 ${probe[1].n}）`);
  assert(probe[1].symbol.includes('image://data:image/svg'), '城市标记为白色空心圆环 SVG');
  assert(probe[2].n === 1 && probe[2].symbol.includes('image://data:image/svg'), '选中城市为白色水滴 pin SVG');

  // 茶金发光边界（geo 基类 borderColor）
  const border = await page.$eval('#mapChart', (el) => {
    const o = echarts.getInstanceByDom(el).getOption();
    return o.geo[0].itemStyle.borderColor;
  });
  assert(border.includes('185, 138, 72') || border.includes('185,138,72'), '行政边界为茶金色');

  // 素材错配修复：济南封面/精选/辖区/榜单
  const cover = await page.$eval('#ccCover', (el) => el.getAttribute('src'));
  assert(cover.includes('spring-baotu'), '济南城市封面换为趵突泉实景');
  const feat = await page.$eval('#featImg', (el) => el.getAttribute('src'));
  assert(feat.includes('spring-baotu'), '精选内容封面换为趵突泉实景');
  const districtImgs = await page.$$eval('.district-card img', (els) => els.map((el) => el.getAttribute('src')));
  assert(districtImgs[0].includes('spring-baotu') && districtImgs[5].includes('jinan-lingyansi'),
    '辖区六卡重映射泉水/济南地标（首历下=趵突泉、末长清=灵岩寺）');
  const nearbyImgs = await page.$$eval('.nearby-item img', (els) => els.map((el) => el.getAttribute('src')).join('|'));
  assert(nearbyImgs.includes('spring-heihu') && nearbyImgs.includes('spring-daming') && nearbyImgs.includes('jinan-qianfoshan'),
    '附近榜单三图对应黑虎泉/大明湖/千佛山');

  assert(errors.length === 0, '桌面：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

/* ---------- 移动 390：业务联动冒烟 ---------- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://127.0.0.1:4610/map.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  const assertM = (cond, msg) => { if (!cond) throw new Error('断言失败: ' + msg); console.log('✓', msg); };

  // 1. 初始济南态
  assertM(await page.textContent('#ccName') === '济南市', '初始城市名片为济南市');
  assertM(await page.locator('.district-card').count() === 6, '济南辖区渲染 6 张卡');
  assertM(await page.$eval('#countySel', (el) => !el.disabled), '县区下拉可用');
  const driftMobile = await driftProbe(page, 'MAP_LANDMARKS');
  assertM(driftMobile.length === 0, `移动点景全部落在本市界内（漂移：${driftMobile.join('、') || '无'}）`);
  const offCenterMobile = await centerProbe(page);
  assertM(offCenterMobile.length === 0, `移动点景全部居中于本市质心（偏离：${offCenterMobile.join('、') || '无'}）`);

  // 2. 下拉切换青岛
  await page.selectOption('#citySel', '青岛市');
  await page.waitForTimeout(500);
  assertM(await page.textContent('#ccName') === '青岛市', '切换后名片变为青岛市');
  assertM(await page.textContent('#crumbCity') === '青岛市', '面包屑同步为青岛市');
  assertM(await page.$eval('#districtEmpty', (el) => !el.hidden), '非济南城市显示辖区空态');
  assertM(await page.$eval('#countySel', (el) => el.disabled), '非济南城市县区下拉禁用');
  const qingdaoStat = await page.textContent('.city-stat__value');
  assertM(qingdaoStat === '1,876', '青岛指标 1,876 正确');

  // 切换后点景/环/pin 系列数量稳定（视觉层不随城市丢失）
  const kept = await page.$eval('#mapChart', (el) =>
    echarts.getInstanceByDom(el).getOption().series.map((s) => s.data.length).join('/'));
  assertM(kept === '6/9/1', `切换青岛后点景/环/pin 系列保留（${kept}）`);

  // 3. 切回济南
  await page.selectOption('#citySel', '济南市');
  await page.waitForTimeout(500);
  assertM(await page.locator('.district-card').count() === 6, '切回济南后辖区恢复 6 张');

  // 4. 切换城市按钮（循环到下一个；DOM click 绕过 fixed TabBar 的命中遮挡）
  await page.$eval('#switchCity', (el) => el.click());
  await page.waitForTimeout(500);
  assertM(await page.textContent('#ccName') === '青岛市', '切换城市按钮轮至青岛市');
  await page.selectOption('#citySel', '济南市');

  // 5. 缩放按钮
  const z0 = await page.$eval('#mapChart canvas', () => true);
  assertM(z0, '地图 canvas 已渲染');
  await page.click('#zoomIn');
  await page.waitForTimeout(300);
  await page.click('#zoomOut');
  await page.waitForTimeout(300);

  // 6. 县区选择 toast
  await page.selectOption('#countySel', { index: 1 });
  await page.waitForTimeout(300);
  assertM(await page.locator('.ql-toast').count() >= 1, '县区选择触发 toast');

  // 7. 五视口横向溢出检查（与 patrol 同口径）
  for (const w of [1536, 1280, 860, 768, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(350);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    assertM(sw <= w, `视口 ${w}px 无横向溢出 (scrollWidth=${sw})`);
  }

  assertM(errors.length === 0, '移动：全程无 console error: ' + JSON.stringify(errors));
  await ctx.close();
}

await browser.close();
console.log('\n全部通过');
