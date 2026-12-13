const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildStyleConfig,
  buildBannerImageList,
  normalizeThemeConfig
} = require('../../themes/onePiece/scripts/builders/theme_config');
const { transformPostContent } = require('../../themes/onePiece/scripts/filters/post');
const { getHostname, isExternalUrl } = require('../../themes/onePiece/scripts/utils/url');

test('theme config builders merge style paths and banner images deterministically', () => {
  const styleConfig = buildStyleConfig({
    baseDir: '/repo',
    existsSync(filePath) {
      return filePath !== 'source/_data/custom.styl';
    },
    resolvePath(baseDir, filePath) {
      return baseDir + '/' + filePath;
    }
  });
  const bannerImages = buildBannerImageList({
    dataBannerImages: ['a', 'b'],
    fallbackPath: '/repo/themes/onePiece/_banner_images.yml',
    loadYaml() {
      throw new Error('fallback should not be loaded when data images exist');
    }
  });
  const themeConfig = normalizeThemeConfig({
    themeConfig: {
      statics: '/',
      darkmode: false,
      quicklink: { timeout: 3000 }
    },
    themeConfigOverride: {
      darkmode: true
    },
    merge(target, source) {
      return Object.assign({}, target, source);
    },
    styleConfig,
    bannerImages
  });

  assert.deepEqual(styleConfig, {
    iconfont: '/repo/source/_data/iconfont.styl',
    colors: '/repo/source/_data/colors.styl'
  });
  assert.deepEqual(bannerImages, ['a', 'b']);
  assert.equal(themeConfig.darkmode, true);
  assert.deepEqual(themeConfig.style, styleConfig);
  assert.deepEqual(themeConfig.banner_images, bannerImages);
});

test('banner image list falls back to the bundled yaml when data banner images are absent', () => {
  const fallback = ['fallback-a', 'fallback-b'];
  const build = dataBannerImages => buildBannerImageList({
    dataBannerImages,
    fallbackPath: '/repo/themes/onePiece/_banner_images.yml',
    loadYaml(filePath) {
      assert.equal(filePath, '/repo/themes/onePiece/_banner_images.yml');
      return fallback;
    }
  });

  assert.deepEqual(build(undefined), fallback);
  assert.deepEqual(build([]), fallback);
});

test('post transform only rewrites external links and lazyloads images', () => {
  const html = '<p><img src="/hero.jpg"><a href="https://example.com/page">外链</a><a href="/internal">内链</a></p>';
  const result = transformPostContent(html, 'https://heyonepiece.com');

  assert.match(result, /<img loading="lazy" src="\/hero.jpg">/);
  assert.match(result, /<a class="exturl" href="https:\/\/example.com\/page" rel="noopener external nofollow noreferrer" target="_blank">外链<\/a>/);
  assert.match(result, /<a href="\/internal">内链<\/a>/);
});

test('url helpers distinguish site-local and external urls', () => {
  assert.equal(getHostname('https://heyonepiece.com/post/'), 'heyonepiece.com');
  assert.equal(isExternalUrl('https://example.com/post/', 'https://heyonepiece.com'), true);
  assert.equal(isExternalUrl('https://heyonepiece.com/about/', 'https://heyonepiece.com'), false);
  assert.equal(isExternalUrl('/about/', 'https://heyonepiece.com'), false);
});
