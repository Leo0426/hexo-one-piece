const { configs } = require('@eslint/js');
const globals = require('globals');

const browser = { module: 'readonly', instantsearch: 'readonly', algoliasearch: 'readonly', jQuery: 'readonly', ...globals.browser, LOCAL: 'readonly', anime: 'readonly', lozad: 'readonly',
  Pjax: 'readonly', quicklink: 'readonly', MiniValine: 'readonly' };
const rules = {
  ...configs.recommended.rules,
  'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }]
};

module.exports = [
  {
    files: ['themes/onePiece/scripts/**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node, hexo: 'readonly' } },
    rules
  },
  {
    files: ['themes/onePiece/source/js/service-portal/*.js'],
    languageOptions: { globals: globals.browser },
    rules
  },
  {
    // The generator combines these sources into one lexical scope. Check references
    // and declarations on the final script too, with the same scope as the browser.
    files: ['themes/onePiece/source/js/_app/*.js'],
    languageOptions: { sourceType: 'script', globals: browser },
    rules: { ...rules, 'no-undef': 'off', 'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none' }] }
  },
  {
    files: ['public/js/app.js'],
    languageOptions: { sourceType: 'script', globals: browser },
    rules: { 'no-undef': 'error', 'no-redeclare': 'error' }
  }
];
