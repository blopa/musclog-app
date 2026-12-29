// Premium UI is on by default in builds; hide it here so suites that do not test it see it off.
process.env.EXPO_PUBLIC_HIDE_PREMIUM_UI = '1';

// Global mocks

// mock the __DEV__ global variable
Object.defineProperty(global, '__DEV__', {
  value: true,
});

// Skip React Native setup for jsdom environment (used for hook tests)
if (process.env.JEST_ENVIRONMENT !== 'jsdom') {
  // React Native's jest setup runs here for node environment
  // This prevents conflicts with jsdom's window object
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

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// `database/adapter.ts` constructs a real native SQLiteAdapter at module scope, which
// needs JSI and cannot exist under Jest. Because `database/database-instance.ts` imports
// it, that would take down every suite whose module graph reaches the database — even
// suites that mock the database itself. `new Database()` only requires a truthy adapter,
// so a stub is enough. Suites that exercise the adapter mock it themselves.
// It keeps the real schema/migrations because WatermelonDB's `Database` constructor
// validates every model class against the adapter's schema.
jest.mock('@/database/adapter', () => ({
  __esModule: true,
  default: {
    migrations: jest.requireActual('@/database/migrations').migrations,
    schema: jest.requireActual('@/database/schema').schema,
  },
}));

// `expo-localization` is stubbed by the manual mock in `__mocks__/`, which Jest applies
// automatically to both the node and jsdom projects.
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
