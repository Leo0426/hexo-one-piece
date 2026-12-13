const { test, expect } = require('@playwright/test');

const openSite = async page => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toHaveClass(/loaded/);
  await expect(page.locator('#loading')).toBeHidden();
};

test('reduced motion switches theme immediately without a scene overlay', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSite(page);
  await page.locator('#nav .theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark', { timeout: 200 });
  await expect(page.locator('#theme-transition:visible, #neko:visible')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
});

test('rapid theme choices settle on the latest choice and release the overlay', async ({ page }) => {
  await openSite(page);
  await page.locator('#nav .theme').evaluate(button => {
    button.click();
    button.click();
  });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('theme'))).toBe('light');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#theme-transition:visible, #neko:visible')).toHaveCount(0, { timeout: 1800 });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
});

test('enabling reduced motion during a transition commits the choice and dismisses the scene', async ({ page }) => {
  await openSite(page);
  await page.locator('#nav .theme').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark', { timeout: 500 });
  await expect(page.locator('#theme-transition')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
});

test('opening scene gives ready content a brief entrance before releasing it', async ({ page }) => {
  await page.addInitScript(() => {
    window.__loadingTiming = {};
    const observer = new MutationObserver(() => {
      const body = document.body;
      if (body?.classList.contains('opening')) window.__loadingTiming.started ??= performance.now();
      if (body?.classList.contains('loaded')) {
        window.__loadingTiming.released = performance.now();
        window.__loadingTiming.blocksInput = document.querySelector('#container').inert
          || getComputedStyle(document.querySelector('#loading')).pointerEvents !== 'none';
        observer.disconnect();
      }
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await openSite(page);
  const timing = await page.evaluate(() => window.__loadingTiming);
  expect(timing.released - timing.started).toBeGreaterThanOrEqual(650);
  expect(timing.released - timing.started).toBeLessThan(1300);
  expect(timing.blocksInput).toBe(false);
  await expect(page.locator('#container')).not.toHaveAttribute('inert', '');
});

test('switching tabs never replays the opening scene or disables ready content', async ({ page }) => {
  await openSite(page);
  const states = await page.evaluate(() => {
    const snapshots = [];
    try {
      for (const state of ['hidden', 'visible', 'hidden', 'visible']) {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
        document.dispatchEvent(new Event('visibilitychange'));
        snapshots.push({
          hidden: getComputedStyle(document.querySelector('#loading')).display === 'none',
          ready: document.body.classList.contains('loaded'),
          inert: document.querySelector('#container').inert
        });
      }
    } finally {
      delete document.visibilityState;
    }
    return snapshots;
  });
  expect(states).toEqual(Array(4).fill({ hidden: true, ready: true, inert: false }));
});

test('slow PJAX navigation shows the compact loading scene and replaces it on success', async ({ page }) => {
  await openSite(page);
  const link = page.locator('.segments.posts .item .btn').first();
  const href = await link.getAttribute('href');
  let release;
  const responseReady = new Promise(resolve => { release = resolve; });
  await page.route(`**${href}`, async route => {
    await responseReady;
    await route.continue();
  });
  try {
    await link.click();
    await expect(page.locator('#main > .loading__scene')).toBeVisible();
    await expect(page.locator('#main .loading__status')).toHaveText('正在加载…');
  } finally {
    release();
  }
  await page.waitForURL(`**${href}`);
  await expect(page.locator('#main > .loading__scene')).toHaveCount(0);
  await expect(page.locator('#main .post')).toBeVisible();
});


test('pending artwork does not block reading and late artwork never reopens the scene', async ({ page }) => {
  let release;
  let requested;
  const artworkReady = new Promise(resolve => { release = resolve; });
  const artworkRequested = new Promise(resolve => { requested = resolve; });
  await page.route('**/loading/luffy-poses.png', async route => {
    requested();
    await artworkReady;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await artworkRequested;
    expect(await page.locator('.loading__image').evaluate(image => image.complete)).toBe(false);
    await expect(page.locator('body')).toHaveClass(/loaded/, { timeout: 1300 });
    await expect(page.locator('#loading')).toBeHidden({ timeout: 1000 });
    await expect(page.locator('#container')).not.toHaveAttribute('inert', '');
    await page.locator('.segments.posts .item .btn').first().click();
    await expect(page.locator('#main .post')).toBeVisible();
  } finally {
    release();
  }
  await expect.poll(() => page.locator('.loading__image').evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('body')).toHaveClass(/loaded/);
});

test('failed opening artwork does not delay entry', async ({ page }) => {
  await page.route('**/loading/luffy-poses.png', route => route.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toHaveClass(/loaded/, { timeout: 1300 });
  await expect(page.locator('#loading')).toBeHidden({ timeout: 1000 });
  await expect(page.locator('.loading__luffy')).toBeHidden();
  await expect(page.locator('#container')).not.toHaveAttribute('inert', '');
});

test('opening scene runs once and releases content while application is pending', async ({ page }, testInfo) => {
  let release;
  let requested;
  const scriptReady = new Promise(resolve => { release = resolve; });
  const scriptRequested = new Promise(resolve => { requested = resolve; });
  await page.route('**/js/app.js*', async route => {
    requested();
    await scriptReady;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'commit' });
    await scriptRequested;
    await expect(page.getByRole('button', { name: '和路飞打个招呼' })).toBeVisible();
    await expect.poll(() => page.locator('.loading__image').evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    expect(await page.locator('.loading__image').evaluate(image => getComputedStyle(image).filter)).toBe('none');
    await expect(page.locator('body')).not.toHaveClass(/loaded/);
    await page.screenshot({ path: testInfo.outputPath('loading-before-ready.png') });
    await page.locator('#loading').waitFor({ state: "hidden", timeout: 2200 });
    await expect(page.locator('#container')).not.toHaveAttribute('inert', '');
  } finally {
    release();
  }
  await page.waitForLoadState('domcontentloaded');
  await expect(page.locator('body')).toHaveClass(/loaded/, { timeout: 1300 });
  await expect(page.locator('#loading')).toBeHidden({ timeout: 1000 });
});

test('greeting Luffy never extends the wait once content is ready', async ({ page }) => {
  let release;
  let requested;
  const ready = new Promise(resolve => { release = resolve; });
  const requestedGate = new Promise(resolve => { requested = resolve; });
  // Hold DOMContentLoaded after the real application has bound the character.
  // This models a pending parser-blocking resource without calling Loader internals.
  await page.route('**/', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('</body>', '<script src="/__loading-init-gate.js"></script></body>') });
  });
  await page.route('**/__loading-init-gate.js', async route => {
    requested();
    await ready;
    await route.fulfill({ contentType: 'application/javascript', body: '' });
  });
  try {
    await page.goto('/', { waitUntil: 'commit' });
    await requestedGate;
    const character = page.getByRole('button', { name: '和路飞打个招呼' });
    await expect(page.locator('#container')).toHaveAttribute('inert', '');
    await character.focus();
    await character.press('Enter');
    await expect(page.locator('.loading__luffy-response')).toHaveText('一起出发！');
    await character.click();
    await expect(page.locator('.loading__luffy-response')).toHaveText('一起出发！');
  } finally {
    release();
  }
  await page.waitForLoadState('domcontentloaded');
  await expect(page.locator('body')).toHaveClass(/loaded/, { timeout: 1300 });
  await expect(page.locator('#loading')).toBeHidden({ timeout: 1000 });
  await expect(page.locator('.loading__luffy-response')).toBeEmpty();
});

test('enabling reduced motion cancels the brief opening wait', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).not.toHaveClass(/loaded/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#loading')).toBeHidden({ timeout: 500 });
  await expect(page.locator('#container')).not.toHaveAttribute('inert', '');
});

test('reduced motion releases ready content immediately even with pending artwork', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let release;
  const artworkReady = new Promise(resolve => { release = resolve; });
  await page.route('**/loading/luffy-poses.png', async route => {
    await artworkReady;
    await route.abort();
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#loading')).toBeHidden({ timeout: 500 });
    expect(await page.locator('#loading').evaluate(overlay => overlay.getAnimations().length)).toBe(0);
    await expect(page.locator('#container')).not.toHaveAttribute('inert', '');
  } finally {
    release();
  }
});

test('the opening wordmark uses Pirata One even without a cached font', async ({page}) => {
  // A hard refresh cannot rely on a previous response. Keep the font URL unavailable.
  await page.route('**/fonts/pirata-one-400.woff2*', route => route.abort());
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  await page.goto('/', {waitUntil: 'commit'});
  await page.locator('body.opening .loading__wordmark').waitFor();
  const {root} = await session.send('DOM.getDocument');
  const {nodeId} = await session.send('DOM.querySelector', {
    nodeId: root.nodeId, selector: '#loading .loading__word'
  });
  // The computed CSS family list alone also reports Pirata One when Georgia is painted.
  const {fonts} = await session.send('CSS.getPlatformFontsForNode', {nodeId});
  expect(fonts.map(font => font.familyName)).toEqual(['Pirata One']);
  await expect(page.locator('#container')).not.toHaveAttribute('inert', '', {timeout: 1500});
});
