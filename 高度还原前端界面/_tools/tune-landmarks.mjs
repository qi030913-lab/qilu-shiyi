// 点景选位器：网格打分 + 坐标下降，输出满足"界内/避标签/避同伴/甜区距质心"的 dx/dy 提案
// 用法：node _tools/tune-landmarks.mjs（提案仅打印，人工复核后写入 data.js）
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';

const RAYS = [
  { page: 'index.html', mobile: false, table: 'HOME_LANDMARKS', tag: 'home-desk' },
  { page: 'index.html', mobile: true, table: 'HOME_LANDMARKS', tag: 'home-mobile' },
  { page: 'map.html', mobile: false, table: 'MAP_LANDMARKS', tag: 'map-desk' },
  { page: 'map.html', mobile: true, table: 'MAP_LANDMARKS', tag: 'map-mobile' },
];

const browser = await chromium.launch();
const all = {};

for (const ray of RAYS) {
  const ctx = await browser.newContext(
    ray.mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:4610/${ray.page}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  all[ray.tag] = await page.evaluate((tableName) => {
    const D = window.QL_DATA;
    const el = document.getElementById('mapChart');
    const chart = echarts.getInstanceByDom(el);
    const toPx = (ll) => chart.convertToPixel({ geoIndex: 0 }, ll);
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
    const inCity = (city, lng, lat) => (polys[city] || []).some((ring) => inRing(lng, lat, ring));

    const centroidOf = {};
    window.SHANDONG_CENTROIDS.forEach((c) => { centroidOf[c.name] = c.centroid || c.center; });
    const cityNames = Object.keys(centroidOf);
    const cityPx = Object.fromEntries(cityNames.map((n) => [n, toPx(centroidOf[n])]));

    // 甜区与净距（像素）：桌面图标半幅≈30、移动≈13
    const CFG = narrow
      ? { ownLo: 12, ownHi: 30, target: 18, labelGap: 13, landGap: 26, edge: 18, step: 0.03, range: 0.6 }
      : { ownLo: 32, ownHi: 78, target: 46, labelGap: 32, landGap: 56, edge: 40, step: 0.03, range: 0.72 };

    const items = D[tableName]
      .filter((lm) => !(narrow ? lm.desk === true : lm.desk === false))
      .map((lm) => {
        const c = centroidOf[lm.city];
        const dx0 = narrow && lm.dxMobile !== undefined ? lm.dxMobile : lm.dx;
        const dy0 = narrow && lm.dyMobile !== undefined ? lm.dyMobile : lm.dy;
        return { city: lm.city, name: lm.name || lm.img.split('/').pop(), c, dx: dx0, dy: dy0, dx0, dy0, ll: null, px: null };
      });

    const score = (it, dx, dy, others) => {
      const ll = [it.c[0] + dx, it.c[1] + dy];
      if (!inCity(it.city, ll[0], ll[1])) return null; // 硬约束：必须在本市界内
      const px = toPx(ll);
      const dOwn = Math.hypot(px[0] - cityPx[it.city][0], px[1] - cityPx[it.city][1]);
      let penalty = 0;
      // 压住本市标签才重罚；不主动追求甜区靶心，保留手工错落
      if (dOwn < CFG.ownLo) penalty += (CFG.ownLo - dOwn) * 80;
      if (dOwn > CFG.ownHi) penalty += (dOwn - CFG.ownHi) * 8;
      // 其它市标签净距
      cityNames.forEach((n) => {
        if (n === it.city) return;
        const d = Math.hypot(px[0] - cityPx[n][0], px[1] - cityPx[n][1]);
        if (d < CFG.labelGap) penalty += (CFG.labelGap - d) * 150;
      });
      // 同伴点景净距
      others.forEach((o) => {
        if (!o.px || o === it) return;
        const d = Math.hypot(px[0] - o.px[0], px[1] - o.px[1]);
        if (d < CFG.landGap) penalty += (CFG.landGap - d) * 110;
      });
      // 画布边缘净距，防图标被卡片裁切（西南菏泽/海角青岛尤甚）
      const w = el.clientWidth, h = el.clientHeight;
      const edgeMin = Math.min(px[0], w - px[0], px[1], h - px[1]);
      if (edgeMin < CFG.edge) penalty += (CFG.edge - edgeMin) * 200;
      // 主导软目标：尽量留在原手工偏移附近，只做最小挪动
      penalty += Math.hypot(dx - it.dx0, dy - it.dy0) * 350;
      return { penalty, px, ll };
    };

    // 坐标下降 3 轮
    for (let round = 0; round < 3; round++) {
      for (const it of items) {
        let best = null;
        for (let dx = -CFG.range; dx <= CFG.range + 1e-9; dx += CFG.step) {
          for (let dy = -CFG.range; dy <= CFG.range + 1e-9; dy += CFG.step) {
            const s = score(it, +dx.toFixed(2), +dy.toFixed(2), items);
            if (s && (!best || s.penalty < best.penalty)) best = { dx: +dx.toFixed(2), dy: +dy.toFixed(2), ...s };
          }
        }
        if (best) { it.dx = best.dx; it.dy = best.dy; it.ll = best.ll; it.px = best.px; }
      }
    }

    return items.map((it) => {
      const own = Math.round(Math.hypot(it.px[0] - cityPx[it.city][0], it.px[1] - cityPx[it.city][1]));
      const nearest = cityNames.map((n) => [n, Math.round(Math.hypot(it.px[0] - cityPx[n][0], it.px[1] - cityPx[n][1]))])
        .sort((a, b) => a[1] - b[1]).slice(0, 2);
      return { city: it.city, name: it.name, dx: it.dx, dy: it.dy, distOwn: own, nearest };
    });
  }, ray.table);

  console.log(`\n===== ${ray.tag} =====`);
  all[ray.tag].forEach((r) =>
    console.log(`${r.city} ${r.name.padEnd(6)} dx=${String(r.dx).padStart(6)} dy=${String(r.dy).padStart(6)} 距质心${String(r.distOwn).padStart(3)}px 最近:${r.nearest.map((n) => `${n[0]}${n[1]}`).join('/')}`));
  await ctx.close();
}
await browser.close();
console.log('\nJSON 提案：');
console.log(JSON.stringify(all, null, 1));
