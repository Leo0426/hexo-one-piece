const test = require('node:test');
const assert = require('node:assert/strict');

const themeEnv = require('../../themes/onePiece/package.json');
const {
  loadThemeScript,
  createHexoStub,
  createRenderContext
} = require('../support/theme_script');

function loadAsset(themeConfig = {}, contextExtras = {}) {
  const hexo = createHexoStub({
    themeConfig: Object.assign({
      statics: '/',
      css: 'css',
      js: 'js',
      vendors: { js: {} }
    }, themeConfig)
  });

  loadThemeScript('helpers/asset.js', hexo);

  return createRenderContext(hexo, contextExtras);
}

test('hexo_env 读运行环境，theme_env 读主题 package.json', () => {
  const context = loadAsset({}, { env: { version: '7.3.0', debug: true } });

  assert.equal(context.hexo_env('version'), '7.3.0');
  assert.equal(context.hexo_env('debug'), true);
  assert.equal(context.theme_env('version'), themeEnv.version);
  assert.equal(context.theme_env('name'), themeEnv.name);
});

test('_vendor_font 在字体未启用时不产出任何标签', () => {
  assert.equal(loadAsset({ font: undefined })._vendor_font(), '');
  assert.equal(loadAsset({ font: { enable: false, global: { family: 'Lato', external: true } } })._vendor_font(), '');
  // 启用但没有任何 external 字体族，同样不产出。
  assert.equal(loadAsset({ font: { enable: true, global: { family: 'Lato', external: false } } })._vendor_font(), '');
});

test('_vendor_font 合并 external 字体族并去重', () => {
  const context = loadAsset({
    font: {
      enable: true,
      global: { family: 'Lato', external: true },
      title: { family: 'Lato', external: true },
      codes: { family: 'Fira Code', external: true }
    }
  });

  const html = context._vendor_font();

  assert.match(html, /^<link rel="stylesheet" href="\/\/fonts\.googleapis\.com\/css\?family=/);
  // 同名字体族只出现一次。
  assert.equal(html.match(/Lato/g).length, 1);
  assert.match(html, /Lato:300,300italic,400,400italic,700,700italic/);
  assert.match(html, /Fira%20Code:300/);
  assert.match(html, /&display=swap&subset=latin,latin-ext/);
});

test('_vendor_js 把启用的第三方库合并成一条 jsdelivr 请求并去重', () => {
  const context = loadAsset({
    vendors: {
      js: {
        pace: 'pace-js@1/pace.min.js',
        pjax: 'pjax@0.2/pjax.min.js',
        lazyload: 'pace-js@1/pace.min.js'
      }
    }
  });

  assert.equal(
    context._vendor_js(),
    '<script src="//cdn.jsdelivr.net/combine/pace-js@1/pace.min.js,pjax@0.2/pjax.min.js"></script>'
  );
  assert.equal(loadAsset({ vendors: { js: null } })._vendor_js(), '');
  assert.equal(loadAsset({ vendors: { js: {} } })._vendor_js(), '');
});

test('_css 与 _js 按静态目录拼路径，并挂上主题版本号做缓存失效', () => {
  const context = loadAsset({ statics: '/', css: 'css', js: 'js' });
  const version = themeEnv.version;

  assert.equal(
    context._css('main.css', 'print.css'),
    `<link rel="stylesheet" href="/css/main.css?v=${version}">`
    + `<link rel="stylesheet" href="/css/print.css?v=${version}">`
  );
  assert.equal(
    context._js('app.js'),
    `<script src="/js/app.js?v=${version}"></script>`
  );
  assert.equal(context._css(), '');
  assert.equal(context._js(), '');
});
