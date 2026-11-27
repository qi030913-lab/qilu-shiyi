// file:// 双开保证冒烟：node _tools/file-protocol-smoke.mjs
// 背景：file:// 直开时本地图片会污染 canvas，运行时 getImageData 抛 SecurityError，
// 点景曾因此全部回退成 ECharts 默认蓝 circle。本守卫专查 http 测试覆盖不到的协议差异：
// 1) 点景符号必须是 image:// cutouts 相对路径，不允许回退 circle
// 2) 每张 PNG 在 file:// 下必须真实解码成功（naturalWidth>0）
// 3) 全程零 console error / pageerror
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const fileUrl = pathToFileURL(path.resolve('index.html')).href;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[console.error]', m.text()); } });
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.goto(fileUrl, { waitUntil: 'networkidle' });
await page.waitForTimeout(1800);

const probe = await page.$eval('#mapChart', (el) => {
  const s = echarts.getInstanceByDom(el).getOption().series[0];
  return { n: s.data.length, symbols: s.data.map((d) => String(d.symbol)) };
});

// 逐一实际加载符号图片，确认 file:// 下能解码，而非仅符号字符串正确
const loads = await page.evaluate(async (symbols) => {
  const load = (sym) => new Promise((resolve) => {
    const src = sym.replace('image://', '');
    const img = new Image();
    img.onload = () => resolve({ src, ok: img.naturalWidth > 0 });
    img.onerror = () => resolve({ src, ok: false });
    img.src = src;
  });
  return Promise.all(symbols.map(load));
}, probe.symbols);

await browser.close();

const badSymbol = probe.symbols.filter((s) => !s.startsWith('image://assets/img/extras/cutouts/'));
const failed = loads.filter((x) => !x.ok);
console.log(`file:// 点景 ${probe.n} 个；图片解码 ${loads.length - failed.length}/${loads.length}；页面错误 ${errors.length}`);
if (badSymbol.length) console.log('非 cutouts 符号（疑似回退蓝点）:', badSymbol);
if (failed.length) console.log('解码失败:', failed);
if (badSymbol.length || failed.length || errors.length) process.exit(1);
console.log('全部通过：file:// 直开无蓝点回退、零页面错误');
