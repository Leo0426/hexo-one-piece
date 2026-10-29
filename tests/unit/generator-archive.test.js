const test = require('node:test');
const assert = require('node:assert/strict');

const { loadThemeScript, createHexoStub } = require('../support/theme_script');
const { createQuery, createPostDate } = require('../support/warehouse');

function createPost(title, isoDate) {
  return { title, path: `${isoDate.replace(/-/g, '/')}/${title}/`, date: createPostDate(isoDate) };
}

const POSTS = [
  createPost('newest', '2026-04-08'),
  createPost('older', '2026-04-07'),
  createPost('last-year', '2025-12-01')
];

function loadArchiveGenerator(options = {}) {
  const { config = {}, posts = POSTS } = options;

  const hexo = createHexoStub({
    config: Object.assign({ archive_dir: 'archives' }, config),
    // archive.js 用 this.model('Post').Query 把分组后的数组重新包成查询对象。
    model: () => ({ Query: function Query(items) { return createQuery(items); } })
  });

  loadThemeScript('generaters/archive.js', hexo);

  const generate = hexo.registry.generators.get('archive');

  return {
    hexo,
    generate,
    run: () => generate.call(hexo, { posts: createQuery(posts) })
  };
}

test('archive.enabled 为 false 时不注册 generator', () => {
  const { generate } = loadArchiveGenerator({ config: { archive: { enabled: false } } });

  assert.equal(generate, undefined);
  // 只有显式 false 才关闭；其它取值仍然注册。
  assert.ok(loadArchiveGenerator({ config: { archive: { enabled: true } } }).generate);
  assert.ok(loadArchiveGenerator().generate);
});

test('archive 为 1 时关闭分页，否则沿用站点 per_page，缺省 10', () => {
  assert.equal(loadArchiveGenerator({ config: { archive: 1 } }).hexo.config.archive_generator.per_page, 0);
  assert.equal(loadArchiveGenerator().hexo.config.archive_generator.per_page, 10);
  assert.equal(loadArchiveGenerator({ config: { per_page: 3 } }).hexo.config.archive_generator.per_page, 3);
  assert.equal(
    loadArchiveGenerator({ config: { per_page: 3, archive_generator: { per_page: 7 } } })
      .hexo.config.archive_generator.per_page,
    7
  );
});

test('archive_generator 默认按年月分组，不按日', () => {
  const { hexo } = loadArchiveGenerator();

  assert.equal(hexo.config.archive_generator.yearly, true);
  assert.equal(hexo.config.archive_generator.monthly, true);
  assert.equal(hexo.config.archive_generator.daily, false);
});

test('没有文章时不产出任何归档页', () => {
  assert.equal(loadArchiveGenerator({ posts: [] }).run(), undefined);
});

test('归档总页不分页，年月页按 per_page 分页', () => {
  const pages = loadArchiveGenerator({ config: { per_page: 2 } }).run();

  assert.deepEqual(pages.map(page => page.path), [
    'archives/',
    'archives/2025/',
    'archives/2025/12/',
    'archives/2026/',
    'archives/2026/04/'
  ]);
  // 总页 perPage 为 0，三篇文章全在一页。
  assert.deepEqual(pages[0].data.posts.map(post => post.title), ['newest', 'older', 'last-year']);
  assert.equal(pages[0].data.total, 1);
  pages.forEach(page => {
    assert.equal(page.data.archive, true);
    assert.deepEqual(page.layout, ['archive', 'index']);
  });
});

test('年月页带上 year 与 month，供模板渲染标题', () => {
  const pages = loadArchiveGenerator().run();
  const byPath = new Map(pages.map(page => [page.path, page.data]));

  assert.equal(byPath.get('archives/2026/').year, 2026);
  assert.equal(byPath.get('archives/2026/').month, undefined);
  assert.equal(byPath.get('archives/2026/12/'), undefined);
  assert.equal(byPath.get('archives/2026/04/').month, 4, 'month 应当是 1-12，而不是 moment 的 0-11');
  assert.deepEqual(
    byPath.get('archives/2026/04/').posts.map(post => post.title),
    ['newest', 'older']
  );
});

test('archive_dir 缺少结尾斜杠时自动补齐', () => {
  const withSlash = loadArchiveGenerator({ config: { archive_dir: 'archives/' } }).run();
  const withoutSlash = loadArchiveGenerator({ config: { archive_dir: 'archives' } }).run();

  assert.deepEqual(withSlash.map(page => page.path), withoutSlash.map(page => page.path));
});

test('关闭 yearly 后只剩归档总页', () => {
  const pages = loadArchiveGenerator({ config: { archive_generator: { yearly: false } } }).run();

  assert.deepEqual(pages.map(page => page.path), ['archives/']);
});

test('开启 daily 后额外产出按日归档页', () => {
  const pages = loadArchiveGenerator({ config: { archive_generator: { daily: true } } }).run();

  assert.deepEqual(pages.map(page => page.path), [
    'archives/',
    'archives/2025/',
    'archives/2025/12/',
    'archives/2025/12/01/',
    'archives/2026/',
    'archives/2026/04/',
    'archives/2026/04/07/',
    'archives/2026/04/08/'
  ]);

  const day = pages.find(page => page.path === 'archives/2026/04/08/').data;
  assert.equal(day.year, 2026);
  assert.equal(day.month, 4);
  assert.equal(day.day, 8);
  assert.deepEqual(day.posts.map(post => post.title), ['newest']);
});

test('用 pagination_dir 生成分页路径', () => {
  const pages = loadArchiveGenerator({
    config: { per_page: 1, pagination_dir: 'p' }
  }).run();

  assert.ok(pages.some(page => page.path === 'archives/2026/p/2/'));
});
