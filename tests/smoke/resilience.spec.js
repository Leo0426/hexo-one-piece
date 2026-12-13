const {test, expect} = require('@playwright/test');
const pages = ['/', '/2026/04/09/2026-4/how-the-economic-machine-works/'];

if (require('node:fs').existsSync('public/services/index.html')) pages.push('/services/');

for (const url of pages) {
  for (const mode of ['offline', 'pending', 'no-js', 'no-vendor']) {
    test.describe(mode + ' ' + url, () => {
      test.use({ javaScriptEnabled: mode !== 'no-js' });
      test('static content remains usable', async ({page}) => {
        await page.route('**/cdn.jsdelivr.net/**', r => mode === 'pending' ? undefined : r.abort());
        if (mode === 'no-vendor') await page.route('**/js/vendor.js*', route => route.abort());
        if (mode === 'pending') await page.route('**/js/vendor.js*', () => {});
        await page.goto(url, {waitUntil: 'commit'});
        await page.locator('#main').waitFor({state:'attached'});
        await page.locator('#loading').waitFor({ state: "hidden", timeout: 2200 });
        await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
        await expect(page.locator('#container')).not.toHaveAttribute('inert', '');
        await page.locator('#nav a[href="/archives/"]').click({ trial: true, timeout: 2000 });
      });
    });
  }
}

test('mobile native navigation and the post list work when scripts fail', async ({page}) => {
  await page.setViewportSize({width: 375, height: 812});
  await page.route('**/js/app.js*', route => route.abort());
  await page.goto('/', {waitUntil: 'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden();
  const item = page.locator('.segments.posts .item').first();
  await expect(item).toHaveCSS('opacity', '1');
  await page.locator('#nav a[href="/archives/"]').click({timeout: 3000});
  await expect(page).toHaveURL('/archives/');
});

test('the portal navigation follows the site data', async ({page}) => {
  const fs = require('node:fs');
  const file = 'source/_data/service_portal.yml';
  const enabled = fs.existsSync(file);
  await page.goto('/', {waitUntil: 'domcontentloaded'});
  await expect(page.locator('#nav a[href="/services/"]')).toHaveCount(enabled ? 1 : 0);
  expect(fs.existsSync('public/services/index.html')).toBe(enabled);
  if (enabled) {
    const {services} = require('js-yaml').load(fs.readFileSync(file, 'utf8'));
    await page.goto('/services/', {waitUntil: 'domcontentloaded'});
    await expect(page.locator('[data-portal-list] a')).toHaveCount(services.length);
    await expect(page.locator('[data-portal-list] a').first()).toHaveAttribute('href', services[0].url);
  }
});
