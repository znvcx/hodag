import js from '@eslint/js';
import globals from 'globals';

export default [
  // run.mjs est fourni et remplacé par Auto-Improve Master : il se corrige là-bas.
  { ignores: ['dist/', 'scripts/auto-improve/run.mjs'] },
  js.configs.recommended,
  { rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }], 'no-empty': ['error', { allowEmptyCatch: true }], eqeqeq: 'error', 'no-shadow': ['error', { hoist: 'functions' }], 'prefer-const': ['error', { destructuring: 'all' }], 'no-var': 'error', 'no-irregular-whitespace': ['error', { skipTemplates: true }] } },
  { files: ['src/*.js', 'src/engine/**', 'src/*/main.js', 'src/fond/desktop.js', 'src/fond/drag.js', 'src/fond/drop.js', 'src/fond/zone.js', 'src/fond/glazewm.js', 'src/fond/game-controller.js', 'test/**', 'scripts/**', '*.js'], languageOptions: { globals: globals.node } },
  { files: ['src/ui/**', 'src/shared/**', 'src/rendu/**', 'src/*/page.js'], languageOptions: { globals: { ...globals.browser, riz: 'readonly', aide: 'readonly', fond: 'readonly' } } },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: globals.node } },
];
