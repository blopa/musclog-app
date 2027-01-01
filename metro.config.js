const path = require('path');
const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const { withNativeWind } = require('nativewind/metro');

// Nothing starts Sentry's web Replay or web feedback widget.
const config = getSentryExpoConfig(__dirname, {
  includeWebReplay: false,
  includeWebFeedback: false,
});
// getSentryExpoConfig leaves packages out through this resolver, so ours has to call it.
const sentryResolveRequest =
  config.resolver.resolveRequest ??
  ((context, moduleName, platform) => context.resolveRequest(context, moduleName, platform));
const storybookEnabled = process.env.STORYBOOK_ENABLED === 'true';
// The EAS archive excludes the catalogue entirely. Load its redirects only for local Storybook.
const { previewModules, fixtures } = storybookEnabled
  ? require('./.rnstorybook/moduleRedirects.js')
  : { previewModules: {}, fixtures: {} };

config.resolver.assetExts = [...(config.resolver.assetExts ?? []), 'wasm'];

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
    ...[].concat(config.resolver.blockList ?? []),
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
    ...[].concat(config.resolver.blockList ?? []),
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
const WEBSITE_TEST_ROUTE = path.join(__dirname, 'app', '(website)', 'test.tsx');
const TEST_ROUTES_DIR = path.join(__dirname, 'app', 'app', 'test') + path.sep;
const TEST_ROUTES_LAYOUT = `${TEST_ROUTES_DIR}_layout.tsx`;
// zod re-exports its error messages in about 50 languages as `z.locales`; it imports English itself.
const ZOD_LOCALE_BARREL = /[\\/]zod[\\/]v4[\\/]locales[\\/]index\.c?js$/;
const PREMIUM_HARNESS_ROUTE = `${TEST_ROUTES_DIR}premium-harness.tsx`;

const isWebsiteRouteOnNative = (filePath, platform) =>
  platform !== 'web' && (WEB_ROUTE_FILE.test(filePath) || filePath === WEBSITE_TEST_ROUTE);

function isTestRouteInRelease(filePath, { dev, platform }) {
  if (dev || !filePath.startsWith(TEST_ROUTES_DIR) || filePath === TEST_ROUTES_LAYOUT) {
    return false;
  }

  if (platform === 'web') {
    return process.env.EXPO_PUBLIC_SCREENSHOT_MODE !== '1';
  }

  return !(filePath === PREMIUM_HARNESS_ROUTE && process.env.EXPO_PUBLIC_PREMIUM_HARNESS === '1');
}

// Sharp is a Node-only native module; stub it so Metro never tries to load it.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // The catalogue is a separate entry point, not an Expo Router route. Both
  // index.js and index.web.js import this entry, including Metro's web shim.
  if (storybookEnabled && moduleName === 'expo-router/entry') {
    return { filePath: path.join(__dirname, '.rnstorybook/index.tsx'), type: 'sourceFile' };
  }

  if (storybookEnabled) {
    if (Object.hasOwn(previewModules, moduleName)) {
      return {
        filePath: path.join(__dirname, '.rnstorybook/fixtures', previewModules[moduleName]),
        type: 'sourceFile',
      };
    }
  }

  // The browser loads a language when it needs it (lang/languagePacks.web.ts); the server that
  // prerenders the pages has to have all of them at once.
  if (
    platform === 'web' &&
    ['node', 'react-server'].includes(context.customResolverOptions?.environment) &&
    /(^|\/)languagePacks$/.test(moduleName)
  ) {
    return {
      filePath: path.resolve(__dirname, 'lang/languagePacks.ts'),
      type: 'sourceFile',
    };
  }

  if (platform !== 'web' && WEB_ONLY_MODULES.some((pattern) => pattern.test(moduleName))) {
    return {
      filePath: path.resolve(__dirname, 'native-empty-stub.js'),
      type: 'sourceFile',
    };
  }

  if (platform === 'web' && /(^|\/)data\/cnfFood(Table|Names[A-Za-z]+)\.json$/.test(moduleName)) {
    return {
      filePath: path.resolve(__dirname, 'cnf-food-table-stub.js'),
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

  // @sentry/react-native 8.28 (the version Expo SDK 58 pins) asks for this inside a try/catch, and
  // expo-router 58 no longer ships it. Sentry 8.41 no longer asks.
  if (moduleName === 'expo-router/build/global-state/router-store') {
    return { type: 'empty' };
  }

  // expo-notifications subscribes to push tokens on import, which browsers do not support.
  if (platform === 'web' && /(^|\/)DevicePushTokenAutoRegistration\.fx$/.test(moduleName)) {
    return {
      filePath: path.resolve(__dirname, 'push-token-registration-stub.js'),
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

  const resolution = sentryResolveRequest(context, moduleName, platform);

  if (resolution.type === 'sourceFile' && ZOD_LOCALE_BARREL.test(resolution.filePath)) {
    return { type: 'empty' };
  }

  if (storybookEnabled && resolution.type === 'sourceFile') {
    // Real UI, synthetic settings/portion data. Never open the app database
    // or send diagnostics from the isolated catalogue.
    const relative = path.relative(__dirname, resolution.filePath).replaceAll(path.sep, '/');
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
    resolution.type === 'sourceFile' &&
    (isWebsiteRouteOnNative(resolution.filePath, platform) ||
      isTestRouteInRelease(resolution.filePath, { dev: context.dev, platform }))
  ) {
    return {
      filePath: path.resolve(__dirname, 'empty-route-stub.js'),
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
