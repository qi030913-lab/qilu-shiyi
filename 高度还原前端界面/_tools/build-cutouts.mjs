// 点景抠白构建：node _tools/build-cutouts.mjs（需先起 4610 静态服务器）
// 为什么需要：file:// 直开时本地 jpeg 会污染 canvas，运行时 getImageData 抛 SecurityError，
// 点景回退成蓝色 circle。改为构建期在 http 同源页内一次性抠白，输出透明 PNG 到
// assets/img/extras/cutouts/，运行时只做 image:// 加载（不读像素，双协议均可）。
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = path.resolve('assets/img/extras/cutouts');
const ENTRY = 'http://127.0.0.1:4610/index.html';

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(ENTRY, { waitUntil: 'networkidle' });

// 浏览器内执行：从 QL_DATA 收集两张点景表的并集，同阈值抠白返回 dataURL
const items = await page.evaluate(async () => {
  const D = window.QL_DATA;
  const all = D.MAP_LANDMARKS.map((x) => x.img).concat(D.HOME_LANDMARKS.map((x) => x.img));
  const srcs = Array.from(new Set(all));
  const cutout = (src) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const S = 256;
      const cv = document.createElement('canvas');
      cv.width = S;
      cv.height = S;
      const ctx = cv.getContext('2d');
      ctx.drawImage(img, 0, 0, S, S);
      const imgData = ctx.getImageData(0, 0, S, S);
      const out = ctx.createImageData(S, S);
      for (let i = 0; i < imgData.data.length; i += 4) {
        const r = imgData.data[i];
        const g = imgData.data[i + 1];
        const b = imgData.data[i + 2];
        out.data[i] = r;
        out.data[i + 1] = g;
        out.data[i + 2] = b;
        const m = Math.min(r, g, b);
        if (m >= 245) out.data[i + 3] = 0;
        else if (m >= 225) out.data[i + 3] = Math.round(((245 - m) / 20) * 255);
        else out.data[i + 3] = 255;
      }
      ctx.putImageData(out, 0, 0);
      resolve({ src, dataUrl: cv.toDataURL('image/png') });
    };
    img.onerror = () => resolve({ src, dataUrl: '' });
    img.src = src;
  });
  return Promise.all(srcs.map(cutout));
});

await mkdir(OUT_DIR, { recursive: true });
let ok = 0;
for (const it of items) {
  if (!it.dataUrl) {
    console.log('FAIL', it.src);
    continue;
  }
  const name = path.basename(it.src).replace(/\.jpe?g$/, '.png');
  const b64 = it.dataUrl.slice(it.dataUrl.indexOf(',') + 1);
  await writeFile(path.join(OUT_DIR, name), Buffer.from(b64, 'base64'));
  console.log('OK ', name);
  ok += 1;
}
await browser.close();
console.log(`\n抠白构建结束：${ok}/${items.length} -> assets/img/extras/cutouts/`);
if (ok !== items.length) process.exit(1);
