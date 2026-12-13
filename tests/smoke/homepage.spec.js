const { test, expect } = require('@playwright/test');
const { readFileSync, existsSync } = require('node:fs');
const { resolve } = require('node:path');
const yaml = require('js-yaml');

const themeConfig = yaml.load(readFileSync(resolve(__dirname, '../../themes/onePiece/_config.yml'), 'utf8'));
const imageSocialLinks = Object.entries(themeConfig.social || {}).filter(([, value]) =>
  String(value).split('||')[1]?.trim().startsWith('image:')
);

const homePath = '/';
const mermaidPostPath = '/2026/04/09/2026-4/how-the-economic-machine-works/';

const clearStoredTheme = async page => {
  await page.addInitScript(() => {
    try {
      localStorage.removeItem('theme');
    } catch (error) {}
  });
};

const waitForSiteReady = async page => {
  await page.waitForFunction(() => document.body.classList.contains('loaded'));
};

const getFirstPostPath = async page => {
  const href = await page.locator('.segments.posts .item .btn').first().getAttribute('href');
  expect(href).toBeTruthy();
  return href;
};

const getFirstPostTitle = async page => {
  const title = await page.locator('.segments.posts .item h3 a').first().textContent();
  expect(title).toBeTruthy();
  return title.trim();
};

test.describe('homepage smoke', () => {
  test('homepage renders hero and sidebar without footer overlap', async ({ page }) => {
    await page.goto(homePath, { waitUntil: 'networkidle' });
    await waitForSiteReady(page);

    await expect(page.locator('#imgs')).toBeVisible();
    await expect(page.locator('#sidebar .author')).toBeVisible();
    await expect(page.locator('#sidebar .menu .item')).toHaveCount(Object.keys(themeConfig.menu).length + Number(existsSync('source/_data/service_portal.yml')));
    for (const [name, value] of imageSocialLinks) {
      const [href, icon, , title] = value.split('||').map(part => part.trim());
      const link = page.locator(`#sidebar .social .item.${name}`);
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('title', title || name);
      await expect(link.locator('img.social-icon')).toHaveAttribute('src', icon.slice('image:'.length));
    }

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);

    const sidebarBox = await page.locator('#sidebar > .inner').boundingBox();
    const footerBox = await page.locator('#footer').boundingBox();
    expect(sidebarBox).not.toBeNull();
    expect(footerBox).not.toBeNull();
    expect(Math.round(sidebarBox.y + sidebarBox.height)).toBeLessThanOrEqual(Math.round(footerBox.y + 2));
  });

  test('homepage keeps scroll height stable when sidebar is taller than the post list', async ({ page }) => {
    await page.goto(homePath, { waitUntil: 'networkidle' });
    await waitForSiteReady(page);

    // Keep the height precondition independent of how many posts the site contains.
    await page.locator('.segments.posts .item').evaluateAll(items => {
      items.slice(1).forEach(item => item.remove());
    });
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.dispatchEvent(new Event('resize'));
    });
    const heights = await page.evaluate(() => ({
      posts: document.querySelector('#main').offsetHeight,
      sidebar: document.querySelector('#sidebar > .inner').offsetHeight
    }));
    expect(heights.sidebar).toBeGreaterThan(heights.posts);

    const samples = [];
    for (const y of [0, 300, 500, 620, 900]) {
      await page.evaluate(scrollTop => window.scrollTo(0, scrollTop), y);
      await page.waitForTimeout(200);
      samples.push(await page.evaluate(() => ({
        scrollHeight: document.body.scrollHeight,
        sidebarClass: document.querySelector('#sidebar')?.className || ''
      })));
    }

    const scrollHeights = [...new Set(samples.map(sample => sample.scrollHeight))];
    expect(scrollHeights).toHaveLength(1);
    expect(samples.every(sample => !sample.sidebarClass.includes('affix'))).toBeTruthy();
  });

  test('post page sidebar tabs switch between overview, related, and contents', async ({ page }) => {
    await page.goto(homePath, { waitUntil: 'networkidle' });
    const postPath = await getFirstPostPath(page);
    await page.goto(postPath, { waitUntil: 'networkidle' });

    const tabs = page.locator('#sidebar .tab .item');
    await expect(tabs).toHaveCount(3);

    await page.locator('#sidebar .tab .item.related').click();
    await expect(page.locator('#sidebar .related.panel')).toHaveClass(/active/);

    await page.locator('#sidebar .tab .item.contents').click();
    await expect(page.locator('#sidebar .contents.panel')).toHaveClass(/active/);

    await page.locator('#sidebar .tab .item.overview').click();
    await expect(page.locator('#sidebar .overview.panel')).toHaveClass(/active/);
  });

  test.describe('default theme follows system color scheme when not forced', () => {
    test('uses dark theme for dark system preference', async ({ page }) => {
      await clearStoredTheme(page);
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.goto(homePath, { waitUntil: 'domcontentloaded' });

      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    });

    test('uses light theme for light system preference', async ({ page }) => {
      await clearStoredTheme(page);
      await page.emulateMedia({ colorScheme: 'light' });
      await page.goto(homePath, { waitUntil: 'domcontentloaded' });

      await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
    });
  });

  test('manual theme choice persists after reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(homePath, { waitUntil: 'networkidle' });

    const html = page.locator('html');
    const themeToggle = page.locator('#nav .right .item.theme');

    await expect(html).not.toHaveAttribute('data-theme', 'dark');
    await themeToggle.click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');

    await page.reload({ waitUntil: 'networkidle' });
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
  });

  test('browserconfig, favicon, and manifest assets are available', async ({ page, request }) => {
    await page.goto(homePath, { waitUntil: 'networkidle' });

    const manifestUrl = await page.locator('link[rel="manifest"]').getAttribute('href');
    const faviconUrl = await page.locator('link[rel="icon"]').getAttribute('href');
    const browserconfigMeta = page.locator('meta[name="msapplication-config"]');
    const browserconfigUrl = await browserconfigMeta.getAttribute('content');

    const manifestResponse = await request.get(manifestUrl);
    const faviconResponse = await request.get(faviconUrl);
    const browserconfigResponse = await request.get(browserconfigUrl);

    expect(manifestResponse.ok()).toBeTruthy();
    expect(faviconResponse.ok()).toBeTruthy();
    expect(browserconfigResponse.ok()).toBeTruthy();
  });

  test('local search fallback returns results and can be closed', async ({ page }) => {
    await page.goto(homePath, { waitUntil: 'networkidle' });
    await waitForSiteReady(page);
    const firstPostTitle = await getFirstPostTitle(page);
    const query = firstPostTitle.slice(0, Math.min(4, firstPostTitle.length));

    await page.locator('#nav .right .item.search').click();
    const searchInput = page.locator('#search .search-input');
    await expect(searchInput).toBeVisible();

    await searchInput.fill(query);
    await expect(page.locator('#search-hits .item').first()).toBeVisible();
    await expect(page.locator('#search-hits .item').first()).toContainText(firstPostTitle);

    await page.locator('#search .close-btn').click();
    await expect(page.locator('#search')).toBeHidden();
  });

  test('comments disabled state is rendered on post pages', async ({ page }) => {
    await page.goto(homePath, { waitUntil: 'networkidle' });
    const postPath = await getFirstPostPath(page);
    await page.goto(postPath, { waitUntil: 'networkidle' });

    await expect(page.locator('#comments .comments-disabled')).toBeVisible();
    await expect(page.locator('#comments .comments-disabled')).toContainText('评论功能暂未开启');
  });

  test('post page renders Mermaid mindmap when enabled', async ({ page }) => {
    await page.goto(mermaidPostPath, { waitUntil: 'networkidle' });

    await expect(page.locator('pre.mermaid svg.mindmapDiagram')).toBeVisible();
  });

  test('pjax navigation keeps sidebar and menu state consistent', async ({ page }) => {
    await page.goto(homePath, { waitUntil: 'networkidle' });
    await waitForSiteReady(page);
    const initialMenuCount = await page.locator('#nav .menu > .item').count();
    const postPath = await getFirstPostPath(page);

    await page.locator('.segments.posts .item:first-child .btn').click();
    await page.waitForURL(`**${postPath}`);
    await expect(page.locator('#sidebar .tab .item')).toHaveCount(3);
    await expect(page.locator('#nav .menu > .item')).toHaveCount(initialMenuCount);

    await page.locator('#nav .menu__site-title').click();
    await page.waitForURL('**/');
    await expect(page.locator('#sidebar .author')).toBeVisible();
    await expect(page.locator('#nav .menu > .item')).toHaveCount(initialMenuCount);
    await expect(page.locator('#nav .menu > .item.title')).toHaveCount(1);
  });
});

test('first hero image is discoverable before application JavaScript runs', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(homePath, { waitUntil: 'domcontentloaded' });
    const hero = page.locator('#imgs img').first();
    await expect(hero).toHaveAttribute('src', /\S+/);
    await expect(hero).toHaveAttribute('fetchpriority', 'high');
    await expect(hero).toHaveAttribute('loading', 'eager');
  } finally {
    await context.close();
  }
});

test('scroll bursts update progress once per frame and retain the final position', async ({ page }) => {
  await page.goto(homePath, { waitUntil: 'networkidle' });
  await waitForSiteReady(page);
  const result = await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(resolve));
    const progress = document.querySelector('.percent');
    let updates = 0;
    const observer = new MutationObserver(records => { updates += records.length; });
    observer.observe(progress, { attributes: true, attributeFilter: ['style'] });
    const content = document.querySelector('main > .inner');
    const heightGetter = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight').get;
    let layoutReads = 0;
    Object.defineProperty(content, 'offsetHeight', {
      configurable: true,
      get() { layoutReads++; return heightGetter.call(this); }
    });
    window.scrollTo(0, 300);
    for (let i = 0; i < 20; i++) window.dispatchEvent(new Event('scroll'));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    observer.disconnect();
    delete content.offsetHeight;
    return { updates, layoutReads, stored: window.__ONEPIECE_APP__.state.scrollAction.y, actual: window.scrollY };
  });
  expect(result.updates).toBeGreaterThan(0);
  expect(result.updates).toBeLessThanOrEqual(2);
  expect(result.layoutReads).toBeLessThanOrEqual(2);
  expect(result.stored).toBe(result.actual);
  await test.info().attach('scroll-work', { body: JSON.stringify(result), contentType: 'application/json' });
});

for (const eventName of ['beforeunload', 'pjax:send']) {
  test(`immediate ${eventName} saves the current position before the scroll frame runs`, async ({ page }) => {
    await page.goto(homePath, { waitUntil: 'networkidle' });
    await waitForSiteReady(page);
    const result = await page.evaluate(async eventName => {
      window.scrollTo(0, 100);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const url = window.location.href;
      window.scrollTo(0, 300);
      const position = window.scrollY;
      // Navigation can occur in the same task as the last scroll event.
      window.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event(eventName));
      return { position, saved: localStorage.getItem(url) };
    }, eventName);
    expect(result.position).toBe(300);
    expect(result.saved).toBe('300');
  });
}
