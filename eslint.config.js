const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Local plugin with custom rules
const localRulesPlugin = require('./eslint-rules');
const simpleImportSort = require('eslint-plugin-simple-import-sort');
const noRelativeImportPaths = require('eslint-plugin-no-relative-import-paths');
const unusedImports = require('eslint-plugin-unused-imports');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/*',
      'coverage/**',
      'app/test/**',
      '**/__tests__/**',
      '**/*.test.ts',
      '**/*.test.tsx',
      '**/*.spec.ts',
      '**/*.spec.tsx',
      'gameboy/**',
      'promo-video/**',
      'spikes/**',
      'services/premium-worker/**',
      '.claude/**',
      '.agents/**',
      'training-data/.venv/**',
      'training-data/output/**',
      'utils/repCountingModel/*.js',
    ],
  },
  {
    files: ['jest.setup.js', 'jest.setup.jsdom.js', '__mocks__/**'],
    languageOptions: {
      globals: {
        jest: 'readonly',
      },
    },
  },
  {
    plugins: {
      local: localRulesPlugin,
      'simple-import-sort': simpleImportSort,
      'no-relative-import-paths': noRelativeImportPaths,
      'unused-imports': unusedImports,
    },
    rules: {
      'react/display-name': 'off',
      'react/jsx-closing-bracket-location': ['warn', 'line-aligned'],
      // Enforce curly braces for all control statements (fixable)
      curly: ['warn', 'all'],
      // Separate blocks/functions (including block-bodied arrow functions) from the next statement.
      'padding-line-between-statements': [
        'warn',
        { blankLine: 'always', prev: ['block-like', 'if', 'function'], next: '*' },
      ],
      // Disallow nested ternary expressions
      'no-nested-ternary': 'warn',
      // Disallow using `&&` inside JSX expression containers (fixable)
      'local/no-jsx-logical-expression': 'error',
      // Require lazy imports for conditionally rendered components (fixable)
      'local/prefer-react-lazy': 'off',
      // Disallow React.lazy and convert back to regular imports (fixable)
      'local/no-react-lazy': 'off',
      // Disallow direct imports from theme.ts
      'local/no-theme-import': 'warn',
      // Modal files that render sub-modals must implement ghost-modal cleanup
      'local/require-sub-modal-cleanup': 'warn',
      // Prevent modal components from being rendered as siblings (iOS UIViewController bug)
      'local/no-sibling-modals': 'warn',
      'local/close-host-after-nested-modals': 'error',
      // NativeWind drops contentContainerClassName on KeyboardAwareScrollView (silent layout bug)
      'local/no-keyboard-aware-content-container-class': 'error',
      // Sort and group imports
      'simple-import-sort/imports': 'warn',
      'simple-import-sort/exports': 'warn',
      // Enforce @/ alias over relative imports (fixable)
      'no-relative-import-paths/no-relative-import-paths': [
        'warn',
        { allowSameFolder: true, rootDir: '.', prefix: '@' },
      ],
      // turn off other conflicting sort rules
      'sort-imports': 'off',
      // Remove unused imports (fixable); the plugin's no-unused-vars replaces the two base rules
      // so an unused import is reported once, with Expo's options unchanged.
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      'unused-imports/no-unused-imports': 'warn',
      'unused-imports/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'none',
          ignoreRestSiblings: true,
          caughtErrors: 'all',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      'react-hooks/exhaustive-deps': [
        'warn',
        // { enableDangerousAutofixThisMayCauseInfiniteLoops: true },
      ],
      'react-hooks/set-state-in-effect': 'error',
      'react-hooks/set-state-in-render': 'error',
      'react-hooks/immutability': 'error',
      'react-hooks/error-boundaries': 'error',
      'react-hooks/preserve-manual-memoization': 'error',
      'react-hooks/purity': 'error',
      'react-hooks/refs': 'error',
      'react-hooks/static-components': 'error',
    },
  },
  {
    files: [
      'utils/voiceInput.ts',
      'utils/voiceCommand/spokenNumbers.ts',
      'utils/voiceCommand/spokenWeight.ts',
      'utils/voiceCommand/spokenMeasurement.ts',
      'utils/voiceCommand/spokenCardio.ts',
    ],
    rules: { 'local/no-long-block-comment': 'error' },
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.d.ts'],
    rules: {
      'unused-imports/no-unused-vars': [
        'warn',
        { vars: 'all', args: 'none', ignoreRestSiblings: true, caughtErrors: 'all' },
      ],
    },
  },
  {
    // TypeScript already reports a missing member of a namespace import, and this rule is one of
    // the slowest. It stays on for the files `npm run typecheck` does not read.
    files: ['**/*.{ts,tsx,mts,cts}'],
    ignores: ['tests/**', 'playwright*.config.ts'],
    rules: {
      'import/namespace': 'off',
    },
  },
  {
    files: [
      '**/*.test.ts',
      '**/*.test.tsx',
      '**/__tests__/**',
      '__mocks__/**',
      'jest.setup.js',
      'jest.setup.jsdom.js',
    ],
    languageOptions: {
      globals: {
        jest: 'readonly',
        describe: 'readonly',
        it: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
      },
    },
  },
]);
