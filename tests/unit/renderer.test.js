const test = require('node:test');
const assert = require('node:assert/strict');
const render = require('../../packages/hexo-renderer-multi-markdown-it/lib/renderer');

test('local Markdown renderer preserves heading anchors, tables, math, diagrams and highlighted diffs', () => {
  const text = [
    '# Example', '', '| A | B |', '| - | - |', '| 1 | 2 |', '',
    '$x^2$', '', '```mermaid', 'graph TD', 'A --> B', '```', '',
    '```diff', '- old', '+ new', '```'
  ].join('\n');
  const html = render.call({config: {}}, {text});
  for (const marker of ['markdownIt-Anchor', '<table>', 'class="katex"', 'mermaid', 'inserted', 'deleted']) {
    assert.ok(html.includes(marker), marker);
  }
});
