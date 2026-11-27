// 点景布局量化体检：测每个点景与本市质心像素距离、是否落在本市行政区多边形内、
// 与各市标签（质心）及其它点景的碰撞。用法：node _tools/measure-landmarks.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';

const RAYS = [
  { page: 'index.html', mobile: false, table: 'HOME_LANDMARKS', label: '首页桌面1536' },
  { page: 'index.html', mobile: true, table: 'HOME_LANDMARKS', label: '首页移动390' },
  { page: 'map.html', mobile: false, table: 'MAP_LANDMARKS', label: '地图页桌面1536' },
  { page: 'map.html', mobile: true, table: 'MAP_LANDMARKS', label: '地图页移动390' },
];

const browser = await chromium.launch();

for (const ray of RAYS) {
  const ctx = await browser.newContext(
    ray.mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
      : { viewport: { width: 1536, height: 1024 } });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:4610/${ray.page}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);

  const report = await page.evaluate((tableName) => {
    const D = window.QL_DATA;
    const el = document.getElementById('mapChart');
    const chart = echarts.getInstanceByDom(el);
    const toPx = (lnglat) => chart.convertToPixel({ geoIndex: 0 }, lnglat);

    // 行政区多边形（GeoJSON MultiPolygon/Polygon）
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
    const cityPx = {};
    Object.entries(centroidOf).forEach(([name, ll]) => { cityPx[name] = toPx(ll); });

    const narrow = el.clientWidth < 430;
    const rows = D[tableName]
      .filter((lm) => !(narrow ? lm.desk === true : lm.desk === false))
      .map((lm) => {
        const c = centroidOf[lm.city];
        const dx = narrow && lm.dxMobile !== undefined ? lm.dxMobile : lm.dx;
        const dy = narrow && lm.dyMobile !== undefined ? lm.dyMobile : lm.dy;
        const ll = [c[0] + dx, c[1] + dy];
        const px = toPx(ll);
        const cpx = cityPx[lm.city];
        const dist = Math.round(Math.hypot(px[0] - cpx[0], px[1] - cpx[1]));
        // 最近的市标签（可能不是自己的市——漂到邻市即可见）
        const nearest = Object.entries(cityPx)
          .map(([name, p]) => ({ name, d: Math.round(Math.hypot(px[0] - p[0], px[1] - p[1])) }))
          .sort((a, b) => a.d - b.d).slice(0, 2);
        const edgeMin = Math.min(px[0], el.clientWidth - px[0], px[1], el.clientHeight - px[1]);
        return {
          city: lm.city, name: lm.name || lm.img.split('/').pop(),
          dx: +dx.toFixed(2), dy: +dy.toFixed(2),
          px: px.map(Math.round), ownCentroidPx: cpx.map(Math.round),
          distToOwn: dist, edgeMin: Math.round(edgeMin), insideOwn: inCity(lm.city, ll[0], ll[1]),
          nearestLabels: nearest,
        };
      });

    // 点景两两像素距离（近似碰撞：桌面图标半幅约 30/25，移动约 13）
    const clashes = [];
    for (let i = 0; i < rows.length; i++) {
      for (let j = i + 1; j < rows.length; j++) {
        const d = Math.hypot(rows[i].px[0] - rows[j].px[0], rows[i].px[1] - rows[j].px[1]);
        if (d < (narrow ? 30 : 62)) clashes.push(`${rows[i].name}×${rows[j].name}=${Math.round(d)}px`);
      }
    }
    return { narrow, rows, clashes };
  }, ray.table);

  console.log(`\n===== ${ray.label}（${report.rows.length} 个点景，narrow=${report.narrow}）=====`);
  report.rows.forEach((r) => {
    const flag = r.insideOwn ? '' : '  ❗漂出本市';
    const far = r.distToOwn > (report.narrow ? 55 : 110) ? '  ⚠离本市过远' : '';
    const clip = r.edgeMin < (report.narrow ? 16 : 38) ? '  ⚠贴画布边' : '';
    console.log(
      `${r.city} ${r.name.padEnd(6)} dx=${String(r.dx).padStart(6)} dy=${String(r.dy).padStart(6)} ` +
      `距质心${String(r.distToOwn).padStart(4)}px 边距${String(r.edgeMin).padStart(4)}px 界内=${r.insideOwn} ` +
      `最近标签:${r.nearestLabels.map((n) => `${n.name}${n.d}px`).join('/')}${flag}${far}${clip}`);
  });
  if (report.clashes.length) console.log('点景碰撞:', report.clashes.join('；'));
  await ctx.close();
}
await browser.close();
