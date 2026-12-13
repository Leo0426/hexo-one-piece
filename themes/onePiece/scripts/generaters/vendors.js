'use strict';

const { buildSync } = require('esbuild');
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join } = require('node:path');

// Only browser distributions are shipped. Keep their licenses with the site.
const core = {
  'pace-js': 'pace.min.js',
  pjax: 'pjax.min.js',
  'whatwg-fetch': 'dist/fetch.umd.js',
  animejs: 'lib/anime.min.js',
  lozad: 'dist/lozad.min.js',
  quicklink: 'dist/quicklink.umd.js'
};

hexo.extend.generator.register('vendors', function() {
  const theme = hexo.theme.config;
  const read = (name, file) => readFileSync(join(hexo.base_dir, 'node_modules', name, file), 'utf8');
  const bundle = Object.entries(core).map(([name, file]) =>
    read(name, file).replace(/^\/\/# sourceMappingURL=.*$/gm, '')
  ).join('\n;\n');
  // Build the core entry against the patched KaTeX in yarn.lock. The upstream
  // prebuilt browser bundle embeds its own older copy.
  const diagram = buildSync({
    stdin: { contents: "import mermaid from 'mermaid'; window.mermaid = mermaid;", resolveDir: hexo.base_dir },
    platform: 'browser', bundle: true, minify: true, write: false, legalComments: 'inline'
  }).outputFiles[0].text;
  const fonts = readdirSync(join(hexo.base_dir, 'node_modules/katex/dist/fonts'))
    .filter(file => /\.(?:woff2?|ttf)$/.test(file))
    .map(file => ({
      path: 'js/vendor/fonts/' + file,
      data: () => readFileSync(join(hexo.base_dir, 'node_modules/katex/dist/fonts', file))
    }));
  const licenses = [...Object.keys(core), 'mermaid', 'katex'].map(name =>
    name + '\n' + read(name, name === 'animejs' ? 'LICENSE.md' : 'LICENSE')
  ).join('\n\n');
  theme.scriptVersions = theme.scriptVersions || {};
  theme.scriptVersions['vendor.js'] = createHash('sha256').update(bundle).digest('hex').slice(0, 16);
  return [
    { path: theme.js + '/vendor.js', data: bundle },
    { path: theme.js + '/vendor/LICENSES.txt', data: licenses },
    { path: 'js/vendor/mermaid.min.js', data: diagram },
    { path: 'js/vendor/katex.min.css', data: read('katex', 'dist/katex.min.css') },
    { path: 'js/vendor/copy-tex.min.js', data: read('katex', 'dist/contrib/copy-tex.min.js') },
    ...fonts
  ];
});
