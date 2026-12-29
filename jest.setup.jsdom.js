// Premium UI is on by default in builds; hide it here so suites that do not test it see it off.
process.env.EXPO_PUBLIC_HIDE_PREMIUM_UI = '1';

jest.setTimeout(15000);

// Setup file for jsdom environment (hook tests)
// This file is used instead of the default jest.setup.js to avoid React Native setup conflicts
// No React Native setup is loaded here, preventing window property conflicts

// mock the __DEV__ global variable (mirrors jest.setup.js — RN always defines this at runtime)
Object.defineProperty(global, '__DEV__', {
  value: true,
});

// jsdom does not expose TextEncoder/TextDecoder, and `@anthropic-ai/sdk` builds one at import time.
// Browsers and Hermes (React Native 0.88) have both, so this only fills the test environment's gap.
if (typeof global.TextEncoder === 'undefined') {
  const { TextDecoder, TextEncoder } = require('util');
  Object.assign(global, { TextDecoder, TextEncoder });
}

// The transition host draws a Skia snapshot, and Skia ships ESM that Jest cannot load. Every suite
// that reaches ThemeProvider or a themed Modal gets a pass-through instead.
jest.mock('platework/src/transition/ThemeTransitionHost', () => ({
  ThemeTransitionHost: ({ children }) => children,
}));
// `platework` reads its theme from its own context. Point it at the app's hook, so a
// suite that mocks `useTheme` themes the library's components too, with no provider.
jest.mock('platework/src/hooks/useTheme', () => ({
  useTheme: () => require('@/hooks/useTheme').useTheme(),
}));
jest.mock('platework/src/config/useThemeConfig', () => ({
  useThemeConfig: () =>
    require('@/components/theme/themeConfig').useAppThemeConfig(
      require('@/hooks/useTheme').useTheme().skin
    ),
}));

// `expo-font` needs the Expo native module core, which jsdom lacks, and every modal reaches it
// through `useDisplayFont`. A suite that drives font loading overrides this.
jest.mock('expo-font', () => ({
  isLoaded: () => false,
  loadAsync: () => Promise.resolve(),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Sheets and the theme picker use a native gesture recognizer; jsdom tests exercise rendered UI, not
// gesture recognition. Keep the module out of Jest's CommonJS runtime, just like worklets.
jest.mock('react-native-gesture-handler', () => {
  const { ScrollView, View } = require('react-native');
  const pan = () => {
    const gesture = {};
    for (const method of [
      'enabled',
      'maxPointers',
      'activeOffsetX',
      'activeOffsetY',
      'failOffsetY',
      'failOffsetX',
      'onUpdate',
      'onEnd',
      'onFinalize',
      'runOnJS',
    ]) {
      gesture[method] = () => gesture;
    }

    return gesture;
  };

  return {
    Gesture: { Pan: pan },
    GestureDetector: ({ children }) => children,
    GestureHandlerRootView: View,
    ScrollView,
  };
});

// `database/adapter.ts` builds a real SQLiteAdapter at module scope, which reaches for a
// native driver that does not exist here. Because `database/database-instance.ts` imports
// it, that would take down every suite whose module graph reaches the database — even
// suites that mock the database itself. Mirrors the same mock in `jest.setup.js`; it keeps
// the real schema/migrations because `new Database()` validates model classes against them.
jest.mock('@/database/adapter', () => ({
  __esModule: true,
  default: {
    migrations: jest.requireActual('@/database/migrations').migrations,
    schema: jest.requireActual('@/database/schema').schema,
  },
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  performAndroidHapticsAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
    Soft: 'soft',
    Rigid: 'rigid',
  },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
  AndroidHaptics: {
    Confirm: 'confirm',
    Reject: 'reject',
    Toggle_On: 'toggle-on',
    Toggle_Off: 'toggle-off',
    Clock_Tick: 'clock-tick',
    Context_Click: 'context-click',
    Long_Press: 'long-press',
    Virtual_Key: 'virtual-key',
  },
}));

jest.mock('expo-crypto', () => {
  let counter = 0;
  // Distinct per call: tests that generate several ids (chat groups, sync ids, optical
  // payloads) must not silently collide on a constant.
  return {
    randomUUID: () => {
      counter += 1;
      return `00000000-0000-4000-a000-${String(counter).padStart(12, '0')}`;
    },
  };
});
