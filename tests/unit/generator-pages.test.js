const test = require('node:test');
const assert = require('node:assert/strict');

const themeEnv = require('../../themes/onePiece/package.json');
const { loadThemeScript, createHexoStub } = require('../support/theme_script');
const { createQuery } = require('../support/warehouse');

test('pages generator 产出分类页、标签页和 404，路径跟随站点目录配置', () => {
  const hexo = createHexoStub({ config: { category_dir: 'categories', tag_dir: 'tags' } });

  loadThemeScript('generaters/pages.js', hexo);

  const pages = hexo.registry.generators.get('pages').call(hexo, {});

  assert.deepEqual(pages, [
    { path: 'categories/index.html', data: { type: 'categories' }, layout: ['page'] },
    { path: 'tags/index.html', data: { type: 'tags' }, layout: ['page'] },
    { path: '404.html', data: { type: '404' }, layout: ['page'] }
  ]);
});

// script generator 把浏览器端模块拼成单个 app.js，并在最前面塞进 CONFIG。
const APP_MODULES = [
  'runtime', 'dom', 'utils', 'player_shared', 'player', 'global', 'sidebar', 'page', 'pjax'
];
const APP_DIR = 'themes/onePiece/source/js/_app';

function createThemeConfig(overrides = {}) {
  return Object.assign({
    statics: '/',
    images: '/images',
    css: 'css',
    js: 'js',
    darkmode: true,
    auto_scroll: false,
    loader: { start: true },
    quicklink: { timeout: 3000, priority: false },
    vendors: { js: {}, css: {} }
  }, overrides);
}

/**
 * 装载 generaters/script.js 并立刻求值它的产物。
 * CONFIG 是拼进脚本文本里的，只能从渲染前的文本里解析回来。
 */
function runScriptGenerator(options = {}) {
  const { themeConfig = {}, config = {}, posts = [] } = options;

  const readPaths = [];
  const renderedEngines = [];
  let script = '';

  const hexo = createHexoStub({
    config,
    themeConfig: createThemeConfig(themeConfig),
    renderSync: ({ text, engine }) => {
      script = text;
      renderedEngines.push(engine);
      return `minified(${text.length})${text}`;
    }
  });

  loadThemeScript('generaters/script.js', hexo, {
    'hexo-fs': {
      readFileSync: filePath => {
        readPaths.push(filePath);
        return Buffer.from(`/*${filePath}*/`);
      }
    }
  });

  const route = hexo.registry.generators.get('script').call(hexo, { posts: createQuery(posts) });
  const output = route.data();

  const marker = ';if (window.lozad';
  const configEnd = script.indexOf(marker);
  assert.ok(configEnd > 0, 'CONFIG 必须在拼接文本的最前面');

  return {
    hexo,
    route,
    output,
    readPaths,
    renderedEngines,
    script,
    config: JSON.parse(script.slice('var CONFIG = '.length, configEnd))
  };
}

test('script generator 输出到主题 js 目录下的 app.js', () => {
  assert.equal(runScriptGenerator().route.path, 'js/app.js');
  assert.equal(runScriptGenerator({ themeConfig: { js: 'assets/js' } }).route.path, 'assets/js/app.js');
});

test('script generator 按固定顺序拼接浏览器端模块', () => {
  const { readPaths, script } = runScriptGenerator();

  assert.deepEqual(readPaths, APP_MODULES.map(name => `${APP_DIR}/${name}.js`));
  // 拼接顺序即执行顺序，runtime 必须最先。
  assert.ok(script.indexOf('runtime.js') < script.indexOf('pjax.js'));
});

test('拼接结果交给 hexo 的 js 渲染器压缩，而不是原样输出', () => {
  const { output, renderedEngines } = runScriptGenerator();

  assert.deepEqual(renderedEngines, ['js']);
  assert.match(output, /^minified\(\d+\)/);
});

test('CONFIG 带上主题版本、站点地址与客户端需要的静态路径', () => {
  const { config } = runScriptGenerator({
    config: { url: 'https://heyonepiece.com', root: '/' },
    themeConfig: { images: '/images', css: 'css' }
  });

  assert.equal(config.version, themeEnv.version);
  assert.equal(config.hostname, 'https://heyonepiece.com');
  assert.equal(config.root, '/');
  assert.equal(config.favicon.normal, '/images/favicon.ico');
  assert.equal(config.favicon.hidden, '/images/failure.ico');
  assert.equal(config.css.valine, 'css/comment.css');
  assert.deepEqual(config.quicklink, { timeout: 3000, priority: false });
});

test('CONFIG 的本地搜索索引只收录已发布且有标题的文章', () => {
  const { config } = runScriptGenerator({
    posts: [
      { title: '已发布', path: '2026/04/07/a/', date: '2026-04-07', categories: [{ name: '安全' }] },
      { title: '草稿', path: '2026/04/06/b/', date: '2026-04-06', published: false },
      { title: '', path: '2026/04/05/c/', date: '2026-04-05' }
    ]
  });

  assert.deepEqual(config.searchLocal, [
    { title: '已发布', path: '2026/04/07/a/', categories: ['安全'] }
  ]);
});

test('未配置 algolia 时 CONFIG 里的 search 保持为空', () => {
  assert.equal(runScriptGenerator().config.search, null);

  const { config } = runScriptGenerator({
    config: { algolia: { appId: 'APP', apiKey: 'KEY', indexName: 'blog' } },
    themeConfig: { search: { hits: 10 } }
  });

  assert.deepEqual(config.search, { appID: 'APP', apiKey: 'KEY', indexName: 'blog', hits: 10 });
});

test('fireworks 开启时追加脚本并写入默认配色', () => {
  const disabled = runScriptGenerator();
  const off = runScriptGenerator({ themeConfig: { fireworks: { enable: false } } });
  const enabled = runScriptGenerator({ themeConfig: { fireworks: { enable: true } } });
  const custom = runScriptGenerator({ themeConfig: { fireworks: { enable: true, color: ['#fff'] } } });

  assert.equal(disabled.readPaths.length, APP_MODULES.length);
  assert.equal(off.readPaths.length, APP_MODULES.length);
  assert.deepEqual(enabled.readPaths.slice(APP_MODULES.length), [`${APP_DIR}/fireworks.js`]);

  assert.equal(disabled.config.fireworks, undefined);
  assert.equal(enabled.config.fireworks.length, 5, '未配置颜色时用内置的五色');
  assert.deepEqual(custom.config.fireworks, ['#fff']);
});

test('搜索索引随文章更新时自动更换脚本缓存键', () => {
  const version = title => runScriptGenerator({
    posts: [{title, path: 'post/', date: '2026-04-07'}]
  }).hexo.theme.config.scriptVersions['app.js'];
  assert.match(version('A'), /^[\da-f]{16}$/);
  assert.equal(version('A'), version('A'));
  assert.notEqual(version('A'), version('B'));
});
