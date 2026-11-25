// 全站多视口巡检：8 页 × 5 视口，断言零横向溢出 + 零 console error
// node _tools/patrol.mjs
import { chromium } from '../../frontend/node_modules/playwright/index.mjs';

const PAGES = ['index', 'map', 'entries', 'entry', 'works', 'teacher', 'ai', 'about'];
const WIDTHS = [1536, 1280, 860, 768, 390];
const browser = await chromium.launch();
let failures = 0;

for (const name of PAGES) {
  const ctx = await browser.newContext({
    viewport: { width: 1536, height: 1024 },
    isMobile: false,
    hasTouch: false,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:4610/${name}.html`, { waitUntil: 'networkidle' });

  const row = [];
  for (const w of WIDTHS) {
    if (w === 390) {
      // 390 用移动上下文（touch + 移动 UA），与各页 interact 套件口径一致
      await ctx.close();
      const mctx = await browser.newContext({
        viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      });
      const mpage = await mctx.newPage();
      const merrors = [];
      mpage.on('console', (m) => { if (m.type() === 'error') merrors.push(m.text()); });
      mpage.on('pageerror', (e) => merrors.push(String(e)));
      await mpage.goto(`http://127.0.0.1:4610/${name}.html`, { waitUntil: 'networkidle' });
      await mpage.waitForTimeout(500);
      const sw = await mpage.evaluate(() => document.documentElement.scrollWidth);
      merrors.forEach((e) => errors.push('[m390] ' + e));
      const ok = sw <= 390 && merrors.length === 0;
      if (sw > 390) failures++;
      row.push(`390:${ok ? 'ok' : 'BAD'}(${sw}${merrors.length ? ',err' + merrors.length : ''})`);
      await mctx.close();
      break;
    }
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(350);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    const ok = sw <= w;
    if (!ok) failures++;
    row.push(`${w}:${ok ? 'ok' : 'BAD(' + sw + ')'}`);
  }
  const errNote = errors.length ? ` consoleErrors=${JSON.stringify(errors)}` : '';
  if (errors.length) failures++;
  console.log(`${name.padEnd(8)} ${row.join('  ')}${errNote}`);
}

await browser.close();
if (failures) {
  console.log(`\n巡检失败 ${failures} 项`);
  process.exit(1);
}
console.log('\n全部通过：8 页 × 5 视口零横向溢出、零 console error');
