const path = require('path');
const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const { withNativeWind } = require('nativewind/metro');

const config = getSentryExpoConfig(__dirname);
const storybookEnabled = process.env.STORYBOOK_ENABLED === 'true';

config.resolver.assetExts = [...(config.resolver.assetExts ?? []), 'wasm'];

// spikes/ holds standalone feasibility experiments (docs/plans/musclog-premium.md) with their own
// node_modules, and services/premium-worker/ is the Premium Cloudflare Worker (its own package,
// never imported).
config.resolver.blockList = [
  ...[].concat(config.resolver.blockList ?? []),
  /^spikes$/,
  new RegExp(`^${path.join(__dirname, 'spikes').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\\\/]`),
  new RegExp(
    `^${path.join(__dirname, 'services', 'premium-worker').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\\\/]`
  ),
];

// `MUSCLOG_WEB_TARGET=app|website` (`npm run web:app` / `web:site`) keeps Metro from crawling the
// other route tree: the two never import each other, so a dev session working on one of them
// carries half the files, a smaller module graph and a smaller heap. Unset (plain `npm run web`,
// every native command and every export) serves both, as before.
const WEB_TARGET_BLOCKED_TREE = { app: 'app/(website)', website: 'app/app' };
const webTarget = process.env.MUSCLOG_WEB_TARGET;

if (webTarget && !(webTarget in WEB_TARGET_BLOCKED_TREE)) {
  throw new Error(`MUSCLOG_WEB_TARGET must be "app" or "website", got "${webTarget}"`);
}

if (webTarget) {
  config.resolver.blockList = [
    ...[].concat(config.resolver.blockList),
    new RegExp(
      `^${path
        .join(__dirname, WEB_TARGET_BLOCKED_TREE[webTarget])
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\\\/]`
    ),
  ];
}

if (storybookEnabled) {
  // Storybook never imports the Router tree; avoid scanning thousands of routes
  // and website assets when loading a small set of component stories.
  const ignoredTree = path.join(__dirname, 'app').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  config.resolver.blockList = [
    ...[].concat(config.resolver.blockList),
    new RegExp(`^${ignoredTree}[\\\\/]`),
  ];
}

// Only the website reads these: its copy, and RevenueCat's web SDK, which react-native-purchases
// requires statically.
const WEB_ONLY_MODULES = [
  /\/locales\/[a-z-]+\/website[A-Za-z]*\.json$/,
  /^@revenuecat\/purchases-js-hybrid-mappings($|\/)/,
];

// expo-router's Android and iOS require.context also matches `*.web.tsx` routes, which native
// never renders.
const WEB_ROUTE_FILE = new RegExp(
  `^${path.join(__dirname, 'app').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\\\/].*\\.web\\.[tj]sx?$`
);

// Sharp is a Node-only native module; stub it so Metro never tries to load it.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // The catalogue is a separate entry point, not an Expo Router route. Both
  // index.js and index.web.js import this entry, including Metro's web shim.
  if (storybookEnabled && moduleName === 'expo-router/entry') {
    return { filePath: path.join(__dirname, '.rnstorybook/index.tsx'), type: 'sourceFile' };
  }

  if (storybookEnabled) {
    const previewModules = {
      'expo-router': 'router.tsx',
      'expo-router/head': 'routerHead.tsx',
      '@react-native-async-storage/async-storage': 'memoryStorage.ts',
      'expo-secure-store': 'memoryStorage.ts',
      'expo-file-system': 'memoryFiles.ts',
      'expo-file-system/legacy': 'memoryFiles.ts',
      'expo-sqlite': 'disabledSqlite.ts',
      'expo-sharing': 'deviceActions.ts',
      'expo-clipboard': 'deviceActions.ts',
      'expo-notifications': 'deviceActions.ts',
      'expo-image-picker': 'deviceActions.ts',
      'expo-document-picker': 'deviceActions.ts',
      'expo-local-authentication': 'deviceActions.ts',
      'expo-store-review': 'deviceActions.ts',
      'expo-print': 'deviceActions.ts',
    };
    if (Object.hasOwn(previewModules, moduleName)) {
      return {
        filePath: path.join(__dirname, '.rnstorybook/fixtures', previewModules[moduleName]),
        type: 'sourceFile',
      };
    }
  }

  if (platform !== 'web' && WEB_ONLY_MODULES.some((pattern) => pattern.test(moduleName))) {
    return {
      filePath: path.resolve(__dirname, 'native-empty-stub.js'),
      type: 'sourceFile',
    };
  }

  if (moduleName === 'sharp' || moduleName.startsWith('sharp/')) {
    return {
      filePath: path.resolve(__dirname, 'sharp-stub.js'),
      type: 'sourceFile',
    };
  }

  // The blog loaders are web-only (they read Markdown with `node:fs/promises`), but they still
  // reach the native graph: expo-router's native require.context matches the `blog/*.web.tsx`
  // route files, and Metro resolves their `await import()` statically. See blog-posts-server-stub.js.
  if (platform !== 'web' && /(^|\/)blogPosts\.server$/.test(moduleName)) {
    return {
      filePath: path.resolve(__dirname, 'blog-posts-server-stub.js'),
      type: 'sourceFile',
    };
  }

  // Mermaid is imported dynamically by the blog post route (web only), but Metro resolves that
  // `import()` statically on native too. Stub it so the diagram library stays out of the app bundle.
  if (platform !== 'web' && (moduleName === 'mermaid' || moduleName.startsWith('mermaid/'))) {
    return {
      filePath: path.resolve(__dirname, 'mermaid-stub.js'),
      type: 'sourceFile',
    };
  }

  // The Anthropic SDK's ESM build has an import cycle (resources/beta/messages/messages.mjs <->
  // index.mjs) whose `export const BETA_*` values are read through re-export getters. In dev,
  // React Refresh walks every module's exports on load, hits a getter while the cycle is still
  // initializing and throws "can't access lexical declaration 'BETA_BROWSER_MEMBER_NAME_VALUES'
  // before initialization", which stops app/_layout.tsx from loading. The CommonJS build assigns
  // plain properties, so the same cycle is harmless. Resolve the package root to it everywhere.
  if (moduleName === '@anthropic-ai/sdk') {
    return {
      filePath: require.resolve('@anthropic-ai/sdk'),
      type: 'sourceFile',
    };
  }

  // VisionCamera throws on import under web. See vision-camera-web-stub.js.
  if (platform === 'web' && moduleName === 'react-native-vision-camera') {
    return {
      filePath: path.resolve(__dirname, 'vision-camera-web-stub.js'),
      type: 'sourceFile',
    };
  }

  const resolution = context.resolveRequest(context, moduleName, platform);

  if (storybookEnabled && resolution.type === 'sourceFile') {
    // Real UI, synthetic settings/portion data. Never open the app database
    // or send diagnostics from the isolated catalogue.
    const relative = path.relative(__dirname, resolution.filePath).replaceAll(path.sep, '/');
    const fixtures = {
      'hooks/useSettings.ts': 'settings.ts',
      'database/services/SettingsService.ts': 'settingsService.ts',
      'hooks/useFoodPortions.ts': 'foodPortions.ts',
      'hooks/useNeedsSetup.ts': 'needsSetup.ts',
      'lang/lang.ts': 'language.ts',
      'utils/websiteAnalytics.ts': 'website/analytics.ts',
      'utils/websiteAnalytics.web.ts': 'website/analytics.ts',
      'utils/themeMirror.ts': 'website/themeMirror.ts',
      'components/website/tools/useToolState.ts': 'website/toolState.ts',

      'components/CameraView.tsx': 'modalB/cameraView.tsx',
      'components/CameraView.web.tsx': 'modalB/cameraView.tsx',
      'components/MenstrualCycleContext.tsx': 'trainingCycle.tsx',
      'components/optical/OpticalScannerCamera.tsx': 'modalB/opticalScanner.tsx',
      'components/optical/OpticalScannerCamera.web.tsx': 'modalB/opticalScanner.tsx',
      'database/exportDb.ts': 'modalB/exportDb.ts',
      'database/exportDb.web.ts': 'modalB/exportDb.ts',
      'database/importDb.ts': 'modalB/importDb.ts',
      'database/preMigrationBackup.ts': 'modalB/backup.ts',
      'database/preMigrationBackup.web.ts': 'modalB/backup.ts',
      'database/services/CycleHealthImportService.ts': 'trainingCycleHealthImport.ts',
      'database/sqliteBackupConvert.ts': 'modalB/sqliteBackup.ts',
      'database/sqliteBackupConvert.web.ts': 'modalB/sqliteBackup.ts',
      'hooks/useCameraCaptureFlow.ts': 'modalB/cameraCapture.ts',
      'hooks/useChartCapture.ts': 'trainingChartCapture.ts',
      'hooks/useChartCapture.web.ts': 'trainingChartCapture.ts',
      'hooks/useClock.ts': 'previewClock.tsx',
      'hooks/useCopyText.ts': 'modalA/useCopyText.ts',
      'hooks/useCycleInsights.ts': 'trainingCycleInsights.ts',
      'hooks/useGalleryCaptureFlow.ts': 'galleryPreview.ts',
      'hooks/useHoldToTranscribe.ts': 'trainingVoiceHold.ts',
      'hooks/useMenstrualCycle.ts': 'trainingCycle.tsx',
      'hooks/useNativeShareText.ts': 'modalA/useNativeShareText.ts',
      'hooks/useNativeShareText.web.ts': 'modalA/useNativeShareText.ts',
      'hooks/useNotificationPreferences.ts': 'modalB/notificationPreferences.ts',
      'hooks/usePremium.ts': 'modalB/premium.ts',
      'hooks/useSpeechAvailability.ts': 'modalB/speech.ts',
      'hooks/useSpeechLanguageDownload.ts': 'modalB/speech.ts',
      'hooks/useStrengthLevels.ts': 'trainingStrengthLevels.ts',
      'hooks/useSupporter.ts': 'modalB/supporter.ts',
      'hooks/useWorkoutFueling.ts': 'trainingWorkoutFueling.ts',
      'modules/witmotion-ble/src/client.ts': 'modalA/witMotionClient.ts',
      'services/AiService.ts': 'modalB/aiService.ts',
      'services/CycleNotificationService.ts': 'trainingCycleNotifications.ts',
      'services/NotificationService.ts': 'modalB/notifications.ts',
      'services/cycleExport.ts': 'trainingCycleExport.ts',
      'services/cycleHealth.ios.ts': 'trainingCycleHealth.ts',
      'services/cycleHealth.ts': 'trainingCycleHealth.ts',
      'services/cycleHealth.web.ts': 'trainingCycleHealth.ts',
      'services/localModels/modelStore.ts': 'modalB/modelStore.ts',
      'services/localModels/modelStore.web.ts': 'modalB/modelStore.ts',
      'services/notificationRefresh.ts': 'modalB/notificationRefresh.ts',
      'services/speech/speechAvailabilityService.ts': 'modalB/speech.ts',
      'services/storageUsage.ts': 'modalB/storage.ts',
      'services/themeAppIcon.ts': 'modalB/themeAppIcon.ts',
      'utils/aiKeyTest.ts': 'modalA/aiKeyTest.ts',
      'utils/bleWorkoutDataStorage.ts': 'modalA/bleWorkoutDataStorage.ts',
      'utils/clearAppData.ts': 'modalA/clearAppData.ts',
      'utils/coachAI.ts': 'modalA/coachAI.ts',
      'utils/dangerousActionAuth.ts': 'modalA/dangerousActionAuth.ts',
      'utils/file.ts': 'modalA/file.ts',
      'utils/file.web.ts': 'modalA/file.ts',
      'utils/galleryImagePicker.ts': 'modalA/galleryImagePicker.ts',

      'hooks/useNavigationItems.ts': 'navigationItems.ts',
      'context/AppLockContext.tsx': 'appLock.tsx',
      'context/SmartCameraContext.tsx': 'smartCamera.tsx',
      'context/SettingsContext.tsx': 'settings.ts',
      'database/adapter.ts': 'memoryAdapter.ts',
      'database/adapter.web.ts': 'memoryAdapter.ts',
      'utils/sentry.ts': 'sentry.ts',
      'utils/feedbackHaptics.ts': 'feedbackHaptics.ts',
    };
    if (Object.hasOwn(fixtures, relative)) {
      return {
        filePath: path.join(__dirname, '.rnstorybook/fixtures', fixtures[relative]),
        type: 'sourceFile',
      };
    }

    if (
      relative === 'database/dbBootCoordinator.ts' ||
      /^database\/adapter(\.|\/)/.test(relative)
    ) {
      throw new Error('Storybook cannot open a production adapter or run the app database boot.');
    }
  }

  if (
    platform !== 'web' &&
    resolution.type === 'sourceFile' &&
    WEB_ROUTE_FILE.test(resolution.filePath)
  ) {
    return {
      filePath: path.resolve(__dirname, 'web-route-stub.js'),
      type: 'sourceFile',
    };
  }

  return resolution;
};

const defaultGetTransformOptions = config.transformer.getTransformOptions;
config.transformer.getTransformOptions = async (entryPoints, options, getDependenciesOf) => {
  const defaults = await defaultGetTransformOptions?.(entryPoints, options, getDependenciesOf);
  return {
    ...defaults,
    transform: { ...defaults?.transform, inlineRequires: options.platform !== 'web' },
  };
};

const nativewindConfig = withNativeWind(config, { input: './global.css' });

// Keep the normal Metro config and dependency graph untouched unless explicitly enabled.
module.exports = storybookEnabled
  ? require('@storybook/react-native/withStorybook').withStorybook(nativewindConfig, {
      configPath: path.join(__dirname, '.rnstorybook'),
      docTools: false,
      enabled: true,
    })
  : nativewindConfig;
