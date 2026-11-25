import { chromium } from '../../frontend/node_modules/playwright/index.mjs';
const browser = await chromium.launch();
const pages = ['index','map','entries','entry','works','teacher','ai','about'];
for (const name of pages) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:4610/${name}.html`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const hero = await page.locator('.hero').count();
  const oldHero = await page.locator('.page-hero').count();
  console.log(name, 'hero='+hero, 'oldPageHero='+oldHero, errors.length?('ERR '+JSON.stringify(errors)):'ok');
  await ctx.close();
}
await browser.close();
