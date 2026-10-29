const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const {
  loadThemeScript,
  createHexoStub,
  createRenderContext
} = require('../support/theme_script');

const SITE_URL = 'https://heyonepiece.com';

function loadEngine(options = {}) {
  const hexo = createHexoStub({
    config: Object.assign({
      url: SITE_URL,
      root: '/',
      permalink: ':year/:month/:day/:title/',
      post_asset_folder: false
    }, options.config),
    themeConfig: Object.assign({
      statics: '/',
      exturl: false,
      banner_image_server: null,
      banner_images: []
    }, options.themeConfig),
    i18n: options.i18n
  });

  loadThemeScript('helpers/engine.js', hexo);

  return { hexo, context: createRenderContext(hexo, options.contextExtras) };
}

test('_url renders站内链接为普通 a 标签', () => {
  const { context } = loadEngine();

  assert.equal(context._url('/about/', '关于'), '<a href="/about/">关于</a>');
  assert.equal(context._url('', '空路径'), undefined);
  assert.equal(context._url(null, '空路径'), undefined);
});

test('_url 给外链补 noopener 与 target', () => {
  const { context } = loadEngine();

  assert.equal(
    context._url('https://example.com/page', '外链'),
    '<a href="https://example.com/page" rel="noopener" target="_blank">外链</a>'
  );
  // 同域绝对链接不算外链，不加 target。
  assert.equal(
    context._url(`${SITE_URL}/about/`, '关于'),
    `<a href="${SITE_URL}/about/">关于</a>`
  );
});

test('_url 在 exturl 开启时把外链换成 span，并保留 rel 清空', () => {
  const { context } = loadEngine({ themeConfig: { exturl: true } });

  const html = context._url('https://example.com/page', '外链', { class: 'extra' });

  assert.equal(
    html,
    '<span class="exturl extra" data-url="aHR0cHM6Ly9leGFtcGxlLmNvbS9wYWdl">外链</span>'
  );
  // exturl 只作用于外链，站内链接仍是 a。
  assert.match(context._url('/about/', '关于'), /^<a /);
});

test('_url 把数组形式的 class 拼成字符串', () => {
  const { context } = loadEngine();

  assert.equal(
    context._url('/about/', '关于', { class: ['nav', 'active'] }),
    '<a href="/about/" class="nav active">关于</a>'
  );
});

test('_image_url 直通外链，其余按静态资源目录拼接', () => {
  const { context } = loadEngine({ themeConfig: { statics: '/' } });

  assert.equal(context._image_url('https://cdn.example.com/a.png'), 'https://cdn.example.com/a.png');
  assert.equal(context._image_url('//cdn.example.com/a.png'), '//cdn.example.com/a.png');
  assert.equal(context._image_url('logo.png'), '/logo.png');
});

test('_image_url 只在 post_asset_folder 开启时插入文章路径', () => {
  const withAssetFolder = loadEngine({ config: { post_asset_folder: true } }).context;
  const withoutAssetFolder = loadEngine({ config: { post_asset_folder: false } }).context;

  assert.equal(withAssetFolder._image_url('hero.jpg', '2026/04/07/post/'), '/2026/04/07/post/hero.jpg');
  assert.equal(withoutAssetFolder._image_url('hero.jpg', '2026/04/07/post/'), '/hero.jpg');
});

test('_cover 的取图优先级：cover > photos > 配图池', () => {
  const { context } = loadEngine({
    themeConfig: { banner_images: ['banner.jpg'] }
  });

  assert.equal(context._cover({ cover: 'hero.jpg', path: '2026/post/' }), '/hero.jpg');
  assert.equal(context._cover({ photos: ['first.jpg', 'second.jpg'], path: '2026/post/' }), '/first.jpg');
  assert.equal(context._cover({ photos: [] }), '/banner.jpg');
  assert.equal(context._cover({}), '/banner.jpg');
});

test('配图池条目：裸文件名补前导斜杠，完整 URL 与绝对路径原样保留', () => {
  const { context } = loadEngine({
    themeConfig: {
      banner_images: [
        'bare.jpg',
        '/absolute.jpg',
        '//cdn.example.com/protocol-relative.jpg',
        'https://cdn.example.com/full.jpg'
      ]
    }
  });

  const expected = new Set([
    '/bare.jpg',
    '/absolute.jpg',
    '//cdn.example.com/protocol-relative.jpg',
    'https://cdn.example.com/full.jpg'
  ]);

  for (let attempt = 0; attempt < 50; attempt++) {
    assert.ok(expected.has(context._cover({})), '单张取图必须落在归一化后的配图池内');
  }
});

test('配图池取多张时返回等量且互不重复的条目', () => {
  const { context } = loadEngine({
    themeConfig: { banner_images: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg', 'e.jpg'] }
  });

  for (let attempt = 0; attempt < 20; attempt++) {
    const covers = context._cover({}, 3);

    assert.equal(covers.length, 3);
    assert.equal(new Set(covers).size, 3);
    covers.forEach(cover => assert.match(cover, /^\/[a-e]\.jpg$/));
  }
});

test('banner_image_server 接管配图池，并给每次取图加随机参数', () => {
  const { context } = loadEngine({
    themeConfig: {
      banner_image_server: 'https://images.example.com/random',
      banner_images: ['never-used.jpg']
    }
  });

  assert.match(context._cover({}), /^https:\/\/images\.example\.com\/random\?\d+$/);

  const covers = context._cover({}, 4);
  assert.equal(covers.length, 4);
  covers.forEach(cover => assert.match(cover, /^https:\/\/images\.example\.com\/random\?\d+$/));
});

test('_md5 对同一路径稳定，且等于 url_for 结果的 md5', () => {
  const { context } = loadEngine();

  const digest = context._md5('/about/');

  assert.equal(digest, crypto.createHash('md5').update('/about/').digest('hex'));
  assert.equal(digest, context._md5('/about/'));
  assert.notEqual(digest, context._md5('/archives/'));
});

test('_permapath 去掉 index.html，并按 permalink 决定是否去掉 .html', () => {
  const prettyPermalink = loadEngine({ config: { permalink: ':year/:title/' } }).context;
  const htmlPermalink = loadEngine({ config: { permalink: ':year/:title.html' } }).context;

  assert.equal(prettyPermalink._permapath('2026/post/index.html'), '2026/post/');
  assert.equal(prettyPermalink._permapath('2026/post.html'), '2026/post');
  assert.equal(htmlPermalink._permapath('2026/post/index.html'), '2026/post/');
  assert.equal(htmlPermalink._permapath('2026/post.html'), '2026/post.html');
});

test('canonical 用 _permapath 生成当前页的规范链接', () => {
  const { context } = loadEngine({
    config: { permalink: ':year/:title/' },
    contextExtras: { url: '2026/post/index.html' }
  });

  assert.equal(context.canonical(), '<link rel="canonical" href="2026/post/">');
});

test('i18n_path 只给非默认语言加前缀', () => {
  const { context } = loadEngine({
    contextExtras: {
      languages: ['zh-CN', 'en'],
      page: { path: 'en/about/index.html', lang: 'en' }
    }
  });

  assert.equal(context.i18n_path('zh-CN'), '/about/index.html');
  assert.equal(context.i18n_path('en'), '/en/about/index.html');
});

test('language_name 在 i18n 无译名时回落到语言代码', () => {
  const { context } = loadEngine({
    i18n: {
      __: language => key => (language === 'zh-CN' ? '简体中文' : key)
    }
  });

  assert.equal(context.language_name('zh-CN'), '简体中文');
  assert.equal(context.language_name('ja'), 'ja');
});
