const path = require('path');
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const tsParser = require('@typescript-eslint/parser');
const tsPlugin = require('@typescript-eslint/eslint-plugin');
const reactHooks = require('eslint-plugin-react-hooks');

// Local plugin with custom rules
const localRulesPlugin = require('./eslint-rules');
const simpleImportSort = require('eslint-plugin-simple-import-sort');
const noRelativeImportPaths = require('eslint-plugin-no-relative-import-paths');
const unusedImports = require('eslint-plugin-unused-imports');
const tailwindcss = require('eslint-plugin-tailwindcss');
const jest = require('eslint-plugin-jest');
const regexp = require('eslint-plugin-regexp');
const reactEffects = require('eslint-plugin-react-you-might-not-need-an-effect');

const ROOT = path.dirname(require.resolve('./package.json'));

const TEST_FILES = ['**/__tests__/**', '**/*.test.ts', '**/*.test.tsx'];

const TYPE_AWARE_FILES = [
  'theme.ts',
  ...[
    'app',
    'components',
    'constants',
    'context',
    'database',
    'hooks',
    'lang',
    'modules',
    'services',
    'types',
    'utils',
    'widgets',
  ].map((dir) => `${dir}/**/*.{ts,tsx}`),
];

const RESTRICTED_IMPORTS = [
  {
    name: 'expo-camera',
    message: 'Camera work goes through react-native-vision-camera (components/CameraView.tsx).',
    allow: [],
  },
  {
    name: 'expo-health-connect',
    message:
      'react-native-health-connect already registers the namespace; a second package breaks the release build.',
    allow: [],
  },
  {
    name: 'expo-sqlite',
    message:
      'Never open expo-sqlite on musclog.db: raw SQL goes through database/wmdbRaw.ts (docs/FIXES.md).',
    allow: [
      'database/preMigrationCapture.ts',
      'database/legacyV1Import.ts',
      'database/sqliteBackupConvert.ts',
      'database/services/MigrationService.ts',
    ],
  },
  {
    name: '@/hooks/useAiEnabled',
    message: 'Read isAiConfigured from useSettings() instead.',
    allow: ['app/app/(tabs)/progress.tsx'],
  },
];

const RESTRICTED_NAMED_IMPORTS = [
  {
    source: 'react-native',
    names: ['KeyboardAvoidingView'],
    message: 'Use KeyboardAwareScrollView from react-native-keyboard-controller.',
    allow: [],
  },
  {
    source: '@sentry/react-native',
    names: ['ErrorBoundary', 'withErrorBoundary'],
    message: 'Sentry.ErrorBoundary writes error.cause and crashed the app; use AppErrorBoundary.',
    allow: [],
  },
  {
    source: 'expo-image-picker',
    names: ['launchImageLibraryAsync'],
    message: 'Pick images through utils/galleryImagePicker.ts.',
    allow: ['utils/galleryImagePicker.ts'],
  },
].map(({ source, names, message, allow }) => ({
  selector: `ImportDeclaration[source.value='${source}'] > ImportSpecifier[imported.name=/^(${names.join('|')})$/]`,
  message,
  allow,
}));

const RESTRICTED_SYNTAX = [
  ...RESTRICTED_NAMED_IMPORTS,
  {
    selector:
      "VariableDeclarator[id.name=/^(isMounted|mounted)(Ref)?$/i] > CallExpression[callee.name='useRef']",
    message:
      'An isMounted ref guards against work that should have been cancelled. Cancel it in the effect cleanup instead (a cancelled flag, an AbortController or an unsubscribe).',
    allow: [],
  },
];

const RESTRICTED_PROPERTIES = [
  {
    object: 'AsyncStorage',
    property: 'clear',
    message: 'On web AsyncStorage is localStorage: use database/asyncStorageReset.ts.',
    allow: ['utils/clearAppData.ts', 'database/seeders/dev.ts', 'app/app/test/debug.tsx'],
  },
  {
    object: 'ImagePicker',
    property: 'launchImageLibraryAsync',
    message: 'Pick images through utils/galleryImagePicker.ts.',
    allow: ['utils/galleryImagePicker.ts'],
  },
  ...['ErrorBoundary', 'withErrorBoundary'].map((property) => ({
    object: 'Sentry',
    property,
    message: 'Sentry.ErrorBoundary writes error.cause and crashed the app; use AppErrorBoundary.',
    allow: [],
  })),
];

const withoutAllowed = (items, file) =>
  items
    .filter((item) => !item.allow.includes(file))
    .map(({ allow: _allow, ...restriction }) => restriction);

const restrictionBlocks = (items, ruleName, toOptions) =>
  [undefined, ...new Set(items.flatMap((item) => item.allow))].map((file) => ({
    ...(file ? { files: [file] } : { ignores: TEST_FILES }),
    rules: { [ruleName]: ['error', ...toOptions(withoutAllowed(items, file))] },
  }));

module.exports = defineConfig([
  { ignores: TEST_FILES, extends: [expoConfig] },
  {
    ignores: [
      'dist/*',
      'coverage/**',
      'app/test/**',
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
    ignores: TEST_FILES,
    plugins: {
      local: localRulesPlugin,
      'simple-import-sort': simpleImportSort,
      'no-relative-import-paths': noRelativeImportPaths,
      'unused-imports': unusedImports,
      tailwindcss,
      regexp,
      'react-you-might-not-need-an-effect': reactEffects,
    },
    settings: {
      tailwindcss: { config: path.join(ROOT, 'tailwind.config.js') },
    },
    rules: {
      'local/no-set-state-in-effect-wrapper': 'error',
      'local/prefer-use-effect-event': 'error',
      'react-you-might-not-need-an-effect/no-derived-state': 'error',
      'react-you-might-not-need-an-effect/no-chain-state-updates': 'error',
      'react-you-might-not-need-an-effect/no-adjust-state-on-prop-change': 'error',
      'react-you-might-not-need-an-effect/no-reset-all-state-on-prop-change': 'error',
      'react-you-might-not-need-an-effect/no-pass-live-state-to-parent': 'error',
      'react-you-might-not-need-an-effect/no-pass-data-to-parent': 'error',
      'react-you-might-not-need-an-effect/no-external-store-subscription': 'error',
      'react-you-might-not-need-an-effect/no-initialize-state': 'error',
      'react-you-might-not-need-an-effect/no-event-handler': 'off',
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
      'tailwindcss/no-custom-classname': ['error', { whitelist: ['expo-web-landing-logo'] }],
      'tailwindcss/no-contradicting-classname': 'error',
      'react/jsx-no-target-blank': 'error',
      'react/jsx-no-script-url': 'error',
      'import/no-mutable-exports': 'error',
      eqeqeq: 'error',
      'no-var': 'error',
      'no-eval': 'error',
      'no-new-func': 'error',
      'no-throw-literal': 'error',
      'prefer-promise-reject-errors': 'error',
      'array-callback-return': 'error',
      'no-unsafe-optional-chaining': 'error',
      'no-cond-assign': 'error',
      'no-fallthrough': 'error',
      'no-case-declarations': 'error',
      'no-prototype-builtins': 'error',
      'no-useless-catch': 'error',
      'no-unsafe-finally': 'error',
      'no-constant-binary-expression': 'error',
      'regexp/no-super-linear-backtracking': 'warn',
      'regexp/no-misleading-unicode-character': 'warn',
      'regexp/no-dupe-disjunctions': 'warn',
      'regexp/no-contradiction-with-assertion': 'warn',
    },
  },
  ...restrictionBlocks(RESTRICTED_IMPORTS, 'no-restricted-imports', (items) => [{ paths: items }]),
  ...restrictionBlocks(RESTRICTED_SYNTAX, 'no-restricted-syntax', (items) => items),
  ...restrictionBlocks(RESTRICTED_PROPERTIES, 'no-restricted-properties', (items) => items),
  {
    files: TYPE_AWARE_FILES,
    ignores: TEST_FILES,
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: ROOT } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-misused-promises': [
        'warn',
        { checksVoidReturn: { attributes: false } },
      ],
      '@typescript-eslint/await-thenable': 'warn',
      '@typescript-eslint/switch-exhaustiveness-check': 'warn',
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
    files: TEST_FILES,
    languageOptions: { parser: tsParser },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    plugins: {
      jest,
      'unused-imports': unusedImports,
      '@typescript-eslint': tsPlugin,
      'react-hooks': reactHooks,
      'simple-import-sort': simpleImportSort,
    },
    settings: { jest: { version: 30 } },
    rules: {
      'unused-imports/no-unused-imports': 'warn',
      'jest/no-focused-tests': 'error',
      'jest/valid-expect': 'error',
      'jest/no-disabled-tests': 'warn',
      'jest/expect-expect': 'warn',
      'jest/no-identical-title': 'warn',
      'jest/no-standalone-expect': 'warn',
      'jest/valid-title': 'warn',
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
