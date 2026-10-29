const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const path = require('node:path');

const assetPath = path.resolve('themes/onePiece/scripts/helpers/asset.js');
const renderVendors = algolia => {
  const helpers = {};
  vm.runInNewContext(fs.readFileSync(assetPath, 'utf8'), {
    require: createRequire(assetPath),
    hexo: {
      config: { algolia },
      theme: { config: { vendors: { js: {
        pace: 'npm/pace', pjax: 'npm/pjax', fetch: 'npm/fetch',
        anime: 'npm/anime', algolia: 'npm/algoliasearch',
        instantsearch: 'npm/instantsearch', lazyload: 'npm/lozad', quicklink: 'npm/quicklink'
      } } } },
      extend: { helper: { register(name, helper) { helpers[name] = helper; } } }
    }
  });
  return helpers._vendor_js();
};

test('local search does not download hosted search libraries', () => {
  const html = renderVendors();
  assert.doesNotMatch(html, /algoliasearch|instantsearch/);
  assert.match(html, /npm\/pjax/);
  assert.match(html, /npm\/lozad/);
});

test('incomplete hosted search credentials retain the local search dependency set', () => {
  assert.doesNotMatch(renderVendors({ appId: 'app' }), /algoliasearch|instantsearch/);
});

test('configured hosted search retains both required libraries', () => {
  const html = renderVendors({ appId: 'app', apiKey: 'key', indexName: 'posts' });
  assert.match(html, /npm\/algoliasearch/);
  assert.match(html, /npm\/instantsearch/);
});
