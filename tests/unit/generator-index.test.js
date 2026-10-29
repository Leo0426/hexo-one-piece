const test = require('node:test');
const assert = require('node:assert/strict');

const { loadThemeScript, createHexoStub } = require('../support/theme_script');
const { createQuery } = require('../support/warehouse');

function createPost(overrides) {
  return Object.assign({ title: '文章', path: '2026/04/07/post/', date: '2026-04-07' }, overrides);
}

function loadIndexGenerator(options = {}) {
  const {
    config = {},
    posts = [],
    categories = [],
    covers = []
  } = options;

  const streams = [];
  const hexo = createHexoStub({ config });

  loadThemeScript('generaters/index.js', hexo, {
    'hexo-fs': {
      existsSync: filePath => covers.includes(filePath),
      createReadStream: filePath => {
        streams.push(filePath);
        return { source: filePath };
      }
    }
  });

  const generate = hexo.registry.generators.get('index');
  assert.ok(generate, 'index.js 应当注册名为 index 的 generator');

  return {
    hexo,
    streams,
    run: () => generate.call(hexo, {
      posts: createQuery(posts),
      categories: createQuery(categories)
    })
  };
}

test('index_generator 的 per_page 来自站点 per_page，缺省为 10', () => {
  assert.equal(loadIndexGenerator().hexo.config.index_generator.per_page, 10);
  assert.equal(loadIndexGenerator({ config: { per_page: 5 } }).hexo.config.index_generator.per_page, 5);
  assert.equal(loadIndexGenerator({ config: { per_page: 0 } }).hexo.config.index_generator.per_page, 0);
  assert.equal(loadIndexGenerator().hexo.config.index_generator.order_by, '-date');
});

test('站点已有的 index_generator 配置优先于默认值', () => {
  const { hexo } = loadIndexGenerator({
    config: { per_page: 5, index_generator: { per_page: 20, order_by: 'title' } }
  });

  assert.equal(hexo.config.index_generator.per_page, 20);
  assert.equal(hexo.config.index_generator.order_by, 'title');
});

test('index generator 把置顶文章移出分页列表，单独挂到 sticky', () => {
  const { run } = loadIndexGenerator({
    config: { per_page: 10 },
    posts: [
      createPost({ title: '置顶', path: '2026/04/09/pinned/', date: '2026-04-09', sticky: true }),
      createPost({ title: '普通一', path: '2026/04/08/a/', date: '2026-04-08' }),
      createPost({ title: '普通二', path: '2026/04/07/b/', date: '2026-04-07' })
    ]
  });

  const pages = run();

  assert.equal(pages.length, 1);
  assert.deepEqual(pages[0].data.posts.map(post => post.title), ['普通一', '普通二']);
  assert.deepEqual(pages[0].data.sticky.map(post => post.title), ['置顶']);
  assert.equal(pages[0].data.__index, true);
});

test('index generator 按 per_page 分页，并用 pagination_dir 生成页码路径', () => {
  const { run } = loadIndexGenerator({
    config: { per_page: 2, pagination_dir: 'p' },
    posts: [
      createPost({ title: '一', date: '2026-04-04' }),
      createPost({ title: '二', date: '2026-04-03' }),
      createPost({ title: '三', date: '2026-04-02' })
    ]
  });

  const pages = run();

  assert.deepEqual(pages.map(page => page.path), ['', 'p/2/']);
  assert.deepEqual(pages[0].data.posts.map(post => post.title), ['一', '二']);
  assert.deepEqual(pages[1].data.posts.map(post => post.title), ['三']);
  pages.forEach(page => assert.deepEqual(page.layout, ['index', 'archive']));
});

test('没有文章时仍产出一张首页，而不是空数组', () => {
  const { run } = loadIndexGenerator({ config: { per_page: 10 } });

  const pages = run();

  assert.equal(pages.length, 1);
  assert.equal(pages[0].path, '');
  assert.deepEqual(pages[0].layout, ['index', 'archive']);
  assert.equal(pages[0].data.__index, true);
  assert.deepEqual(pages[0].data.catlist, []);
});

test('index generator 把分类封面作为独立产物排在首页之前', () => {
  const { run, streams } = loadIndexGenerator({
    config: { per_page: 10 },
    posts: [createPost({})],
    categories: [
      { _id: 'security', name: '安全', slug: 'security', path: 'categories/security/', length: 3 },
      { _id: 'engineering', name: '工程', slug: 'engineering', path: 'categories/engineering/', length: 1 }
    ],
    covers: ['source/_posts/security/cover.jpg']
  });

  const routes = run();

  // 只有存在 cover.jpg 的分类才产出封面路由。
  assert.equal(routes[0].path, 'security/cover.jpg');
  assert.equal(routes.length, 2);
  assert.deepEqual(routes[0].data(), { source: 'source/_posts/security/cover.jpg' });
  assert.deepEqual(streams, ['source/_posts/security/cover.jpg'], '封面应当惰性读取，直到 data() 被调用');
  assert.deepEqual(routes[1].data.catlist.map(category => category._id), ['security']);
});
