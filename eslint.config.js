const path = require('path');
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const tsParser = require('@typescript-eslint/parser');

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

const TYPE_AWARE_FILES = require('./tsconfig.json').include.map((entry) =>
  /\.tsx?$/.test(entry) ? entry : `${entry}/**/*.{ts,tsx}`
);

const RESTRICTED_IMPORTS = [
  {
    name: '@/utils/mealTypeForHour',
    message:
      'Default a meal type with utils/defaultMealType.ts: a meal tracked minutes ago outranks the clock.',
    allow: ['utils/foodDayReview.ts'],
  },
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
    name: 'expo-haptics',
    message:
      'Play haptics through utils/feedbackHaptics.ts: it honours the Haptic feedback setting and uses the platform constants on Android.',
    allow: ['utils/feedbackHaptics.ts', 'utils/restTimerHaptics.ts'],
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
];

const BANNED_MEMBERS = [
  {
    module: 'expo-router',
    names: ['useRootNavigationState'],
    message:
      'It re-renders its caller on every navigation change, and a tab screen stays mounted, so every tab switch pays for it (docs/FIXES.md). A screen needs no wait for the navigator.',
    allow: ['app/index.tsx', 'app/index.web.tsx'],
  },
  {
    module: 'react-native',
    names: ['KeyboardAvoidingView'],
    message: 'Use KeyboardAwareScrollView from react-native-keyboard-controller.',
    allow: [],
  },
  {
    module: 'react-native',
    names: ['Animated'],
    message:
      'Animate with react-native-reanimated: a native-driven Animated view leaves measure() at its start position, so Pressable drops taps (docs/FIXES.md).',
    allow: [],
  },
  {
    module: 'react-native',
    names: ['Switch'],
    message: 'Use Switch from platework/src/components/Switch, which follows the theme skin.',
    allow: ['components/theme/flat/FlatSwitch.tsx'],
  },
  {
    module: 'lucide-react-native',
    names: ['ArrowLeft'],
    message:
      'A back button is platework/src/components/BackButton, so every one follows the theme.',
    allow: [
      'components/theme/flat/FlatBackButton.tsx',
      'components/website/**',
      'app/(website)/**',
      'app/app/test/**',
    ],
  },
  {
    module: 'lucide-react-native',
    names: ['Edit', 'Edit2', 'Edit3', 'SquarePen', 'PencilLine'],
    message: 'Edit is always the Pencil icon (docs/DESIGN.md, One icon per action).',
    allow: ['components/website/**', 'app/(website)/**', 'app/app/test/**'],
  },
  {
    module: '@sentry/react-native',
    namespace: 'Sentry',
    names: ['ErrorBoundary', 'withErrorBoundary'],
    message: 'Sentry.ErrorBoundary writes error.cause and crashed the app; use AppErrorBoundary.',
    allow: [],
  },
  {
    module: 'expo-image-picker',
    namespace: 'ImagePicker',
    names: ['launchImageLibraryAsync'],
    message: 'Pick images through utils/galleryImagePicker.ts.',
    allow: ['utils/galleryImagePicker.ts'],
  },
];

const RESTRICTED_SYNTAX = [
  ...BANNED_MEMBERS.map(({ module, names, message, allow }) => ({
    selector: `ImportDeclaration[source.value='${module}'] > ImportSpecifier[imported.name=/^(${names.join('|')})$/]`,
    message,
    allow,
  })),
  {
    selector:
      "VariableDeclarator[id.name=/^(isMounted|mounted)(Ref)?$/i] > CallExpression[callee.name='useRef']",
    message:
      'An isMounted ref guards against work that should have been cancelled. Cancel it in the effect cleanup instead (a cancelled flag, an AbortController or an unsubscribe).',
    allow: [],
  },
  {
    selector:
      "CallExpression[callee.property.name=/^(fetchCount|observeCount)$/] CallExpression[callee.object.name='Q'][callee.property.name=/^(take|skip)$/]",
    message:
      'The phone database refuses to count a query with Q.take or Q.skip (the test one accepts it). Count without them.',
    allow: [],
  },
  {
    selector: "JSXOpeningElement[name.name='Modal'] > JSXAttribute[name.name='key']",
    message:
      'A key on a Modal replaces the native modal. Changed after the render that opens it, it presents the modal, dismisses it and presents it again (a slide up, down and up). FullScreenModal picks a fresh key in the opening render; no other modal needs one (docs/FIXES.md).',
    allow: ['components/modals/FullScreenModal.tsx'],
  },
  {
    selector: 'CallExpression[callee.property.name=/^(fix|backfill|repair|migrate|purge)[A-Z]/]',
    message:
      'A data fix is a BOOT_MIGRATIONS entry in database/dbBootCoordinator.ts, so restore and clear data wait for it.',
    allow: ['database/**', 'hooks/useOldDatabaseMigration.ts'],
  },
];

const RESTRICTED_PROPERTIES = [
  ...BANNED_MEMBERS.filter((ban) => ban.namespace).flatMap(({ namespace, names, message, allow }) =>
    names.map((property) => ({ object: namespace, property, message, allow }))
  ),
  {
    object: 'AsyncStorage',
    property: 'clear',
    message: 'On web AsyncStorage is localStorage: use database/asyncStorageReset.ts.',
    allow: ['utils/clearAppData.ts', 'database/seeders/dev.ts', 'app/app/test/debug.tsx'],
  },
  {
    object: 'window',
    property: 'matchMedia',
    message: 'Follow a media query with useMediaQuery (hooks/useMediaQuery.ts).',
    allow: [
      'hooks/useMediaQuery.ts',
      'components/website/WebsiteWrapper.web.tsx',
      'components/ConfettiOverlay.web.tsx',
      'hooks/useBlogGalleries.ts',
    ],
  },
];

const SNAPSHOT_MATCHERS = [
  'toMatchSnapshot',
  'toMatchInlineSnapshot',
  'toThrowErrorMatchingSnapshot',
  'toThrowErrorMatchingInlineSnapshot',
];

const SNAPSHOT_MODIFIER_CHAINS = [
  '',
  'not.',
  'resolves.',
  'rejects.',
  'resolves.not.',
  'rejects.not.',
];

const BANNED_SNAPSHOT_MATCHERS = Object.fromEntries(
  SNAPSHOT_MATCHERS.flatMap((matcher) =>
    SNAPSHOT_MODIFIER_CHAINS.map((chain) => [
      `${chain}${matcher}`,
      'Snapshots hide what is being checked and grow into one broad test: assert the specific values.',
    ])
  )
);

const withoutAllowed = (items, file) =>
  items
    .filter((item) => !item.allow.includes(file))
    .map(({ allow: _allow, ...restriction }) => restriction);

const restrictionBlocks = (items, ruleName, toOptions) =>
  [undefined, ...new Set(items.flatMap((item) => item.allow))].map((file) => ({
    ...(file && { files: [file] }),
    ignores: TEST_FILES,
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
      'spikes/**',
      'vendor/ble-scale-sync/**',
      'services/premium-worker/**',
      '.claude/**',
      '.agents/**',
      '.rnstorybook/storybook.requires.ts',
      'storybook-static/**',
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
      'local/no-render-phase-set-state': 'error',
      'local/prefer-early-return': 'warn',
      'react-you-might-not-need-an-effect/no-derived-state': 'error',
      'react-you-might-not-need-an-effect/no-chain-state-updates': 'error',
      'react-you-might-not-need-an-effect/no-adjust-state-on-prop-change': 'error',
      'react-you-might-not-need-an-effect/no-reset-all-state-on-prop-change': 'error',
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
      'local/no-platform-suffix-import': 'error',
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
      'tailwindcss/no-custom-classname': [
        'error',
        {
          whitelist: [
            'expo-web-landing-logo',
            'site-(bar|bare|card|chip|chips|display|field|footer|header|key|link|list|mosaic|option)',
            'site-(outline-black|plate-pink|popover|section|slab|solid|sticker|tile)',
            'site-tone-(primary|cyan|pink|orange|yellow|lilac|paper)',
          ],
        },
      ],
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
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'local/no-function-style': 'error',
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
    plugins: {
      jest,
      'unused-imports': unusedImports,
    },
    settings: { jest: { version: 30 } },
    rules: {
      'unused-imports/no-unused-imports': 'warn',
      'jest/no-restricted-matchers': ['error', BANNED_SNAPSHOT_MATCHERS],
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
