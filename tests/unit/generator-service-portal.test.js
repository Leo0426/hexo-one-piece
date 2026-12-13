const test = require('node:test');
const assert = require('node:assert/strict');
const { loadThemeScript, createHexoStub } = require('../support/theme_script');

function generate(data) {
  const hexo = createHexoStub();
  loadThemeScript('generaters/service_portal.js', hexo);
  return hexo.registry.generators.get('service_portal')({ data });
}

const provider = {server: 'https://sso.example.org', realm: 'demo', client_id: 'example'};

test('服务门户仅在配置站点数据时生成静态页面', () => {
  assert.deepEqual(generate({}), []);
  const services = [{ name: 'Example', panel: 'news', url: 'https://example.org/' }];
  const [page] = generate({ service_portal: { ...provider, services } });
  assert.equal(page.path, 'services/index.html');
  assert.deepEqual(page.layout, ['service_portal']);
});

test('服务门户拒绝缺失、非 HTTPS 或含凭据的链接', () => {
  for (const url of [undefined, '/app/', 'http://example.org/', 'javascript:void(0)', 'https://user:pass@example.org/']) {
    const services = [{ name: 'Example', panel: 'news', url }];
    assert.throws(() => generate({ service_portal: { ...provider, services } }), /service_portal\.services\[0\]\.url/);
  }
});
