const test = require('node:test');
const assert = require('node:assert/strict');

const {
  loadThemeScript,
  createHexoStub,
  createRenderContext
} = require('../support/theme_script');
const { createQuery } = require('../support/warehouse');

const pangu = { spacing: text => text.replace(/([一-龥])([A-Za-z])/g, '$1 $2') };

function loadCategories(options = {}) {
  const {
    categories = [],
    covers = [],
    config = {},
    themeConfig = {}
  } = options;

  const hexo = createHexoStub({
    config: Object.assign({ category_dir: 'categories' }, config),
    themeConfig
  });

  loadThemeScript('helpers/list_categories.js', hexo, {
    'hexo-fs': { existsSync: filePath => covers.includes(filePath) },
    pangu
  });

  return createRenderContext(hexo, {
    site: { categories: createQuery(categories) }
  });
}

const SECURITY = {
  _id: 'security',
  name: '安全',
  slug: 'security',
  path: 'categories/security/',
  length: 4
};
const INCIDENT = {
  _id: 'incident',
  parent: 'security',
  name: '应急响应',
  slug: 'security/incident-response',
  path: 'categories/security/incident-response/',
  length: 2
};
const ENGINEERING = {
  _id: 'engineering',
  name: '工程',
  slug: 'engineering',
  path: 'categories/engineering/',
  length: 1
};
const EMPTY = {
  _id: 'empty',
  name: '空分类',
  slug: 'empty',
  path: 'categories/empty/',
  length: 0
};

test('_list_categories 在没有分类时返回空串', () => {
  assert.equal(loadCategories({ categories: [] })._list_categories(), '');
});

test('_list_categories 默认只渲染顶级分类，并跳过没有文章的分类', () => {
  const context = loadCategories({ categories: [SECURITY, INCIDENT, ENGINEERING, EMPTY] });

  const html = context._list_categories();

  assert.equal(
    html,
    '<div><h2 class="item header"><a itemprop="url" href="/categories/security/">安全</a>'
    + '<small>( 4 )</small></h2></div>'
    + '<div><h2 class="item header"><a itemprop="url" href="/categories/engineering/">工程</a>'
    + '<small>( 1 )</small></h2></div>'
  );
  // 子分类不属于顶级，depth 为 0 时不出现。
  assert.doesNotMatch(html, /应急响应/);
  assert.doesNotMatch(html, /空分类/);
});

test('_list_categories 按 depth 展开子分类并降级标签', () => {
  const context = loadCategories({ categories: [SECURITY, INCIDENT, ENGINEERING, EMPTY] });

  const html = context._list_categories(2);

  assert.match(
    html,
    /<h2 class="item header"><a itemprop="url" href="\/categories\/security\/">安全<\/a><small>\( 4 \)<\/small><\/h2>/
  );
  assert.match(
    html,
    /<h3 class="item section"><a itemprop="url" href="\/categories\/security\/incident-response\/">应急响应<\/a><small>\( 2 \)<\/small><\/h3>/
  );
  // 子分类必须包在父分类那一层 div 里。
  assert.match(html, /应急响应<\/a><small>\( 2 \)<\/small><\/h3><\/div>/);
});

test('_categories 只收录带 cover.jpg 的分类', () => {
  const context = loadCategories({
    categories: [SECURITY, INCIDENT, ENGINEERING],
    covers: ['source/_posts/security/cover.jpg']
  });

  const result = context._categories();

  assert.deepEqual(Object.keys(result), ['security']);
  assert.equal(result.security.name, '安全');
  assert.deepEqual(result.security.child.map(cat => cat._id), ['incident']);
});

test('_categories 把 slug 的父级路径写进 class，末段不计入', () => {
  const context = loadCategories({
    categories: [SECURITY, INCIDENT],
    covers: [
      'source/_posts/security/cover.jpg',
      'source/_posts/security/incident-response/cover.jpg'
    ]
  });

  const result = context._categories();

  assert.equal(result.security.class, '');
  assert.equal(result.incident.class, 'security');
  // 叶子分类没有子分类时不挂 child。
  assert.equal(result.incident.child, undefined);
});

test('_categories 只在主题开启 pangu 时做中英文分词', () => {
  const category = () => Object.assign({}, SECURITY, { _id: 'ops', name: '安全Ops', slug: 'ops', path: 'categories/ops/' });
  const covers = ['source/_posts/ops/cover.jpg'];

  const withPangu = loadCategories({ categories: [category()], covers, themeConfig: { pangu: true } });
  const withoutPangu = loadCategories({ categories: [category()], covers, themeConfig: { pangu: false } });

  assert.equal(withPangu._categories().ops.name, '安全 Ops');
  assert.equal(withoutPangu._categories().ops.name, '安全Ops');
});

test('_category_prev 只为子分类输出父分类链接', () => {
  const context = loadCategories({ categories: [SECURITY, INCIDENT] });

  assert.equal(
    context._category_prev('应急响应'),
    '<a href="/categories/security/">安全</a>'
  );
  assert.equal(context._category_prev('安全'), '');
  assert.equal(context._category_prev('不存在'), '');
});

test('_category_posts 列出同分类文章，并给当前文章加 active', () => {
  const posts = [
    { title: '第二篇', path: '2026/04/08/second/', date: '2026-04-08' },
    { title: '第一篇', path: '2026/04/07/first/', date: '2026-04-07' }
  ];
  const category = Object.assign({}, INCIDENT, { posts: createQuery(posts) });
  const context = loadCategories({ categories: [SECURITY, category] });

  const html = context._category_posts({
    path: '2026/04/07/first/',
    categories: { length: 2, toArray: () => [SECURITY, category] }
  });

  assert.equal(
    html,
    '<li class="active"><a href="/2026/04/07/first/" rel="bookmark" title="第一篇">第一篇</a></li>'
    + '<li><a href="/2026/04/08/second/" rel="bookmark" title="第二篇">第二篇</a></li>'
  );
});

test('_category_posts 在页面没有分类时返回空串', () => {
  const context = loadCategories({ categories: [SECURITY] });

  assert.equal(context._category_posts({ path: 'x/', categories: { length: 0, toArray: () => [] } }), '');
  assert.equal(context._category_posts({ path: 'x/' }), '');
});
