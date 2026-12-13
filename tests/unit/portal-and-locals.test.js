const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadThemeScript, createHexoStub } = require('../support/theme_script');

function generate(portal) {
  const hexo = createHexoStub();
  loadThemeScript('generaters/service_portal.js', hexo);
  return hexo.registry.generators.get('service_portal')({ data: { service_portal: portal } });
}
const service = { name: 'News', url: 'https://news.example.org/', panel: 'news' };
const config = { server: 'https://example.org/sso', realm: 'demo', client_id: 'portal', services: [service] };
test('portal rejects invalid providers and malformed or ambiguous cards', () => {
  for (const override of [
    { server: 'http://example.org' }, { server: 'https://example.org/?a=1' },
    { realm: '../demo' }, { client_id: '' }, { services: [] },
    { services: [service, { ...service, url: 'https://other.example.org', name: 'news' }] },
    { services: [service, { ...service, name: 'Other', url: 'https://NEWS.example.org' }] },
    ...[{name: ' '}, {url: 'https://user@example.org'}, {panel: 'unknown'}, {url: '/admin'}]
      .map(changes => ({ services: [{...service, ...changes}] }))
  ]) assert.throws(() => generate({...config, ...override}), /service_portal/);
});

test('template locals keep real languages and format categories, title and archive month', () => {
  for (const languages of [['zh-CN', 'en'], ['zh-CN', 'default', 'en']]) {
    const hexo = createHexoStub({ i18n: {languages}, config: {url: 'https://example.org/', title: 'Site'} });
    loadThemeScript('filters/locals.js', hexo);
    const page = {language: 'en', categories: [{name: 'News'}, {name: 'Books'}], category: 'News', month: 3};
    const locals = {page, theme: {creative_commons: {}}, __: key => key};
    hexo.registry.filters.get('template_locals')[0].fn(locals);
    assert.deepEqual(locals.languages, ['zh-CN', 'en']);
    assert.equal(locals.title, 'Site');
    assert.equal(page.lang, 'en');
    assert.equal(page.title, 'News');
    assert.equal(page.lastcat, 'Books');
    assert.equal(page.month, '03');
  }
});
