// Jest runs with `__DEV__` on, so this is the development build.
jest.mock('@sentry/react-native', () => ({ init: jest.fn(), close: jest.fn() }));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0' }));
jest.mock('expo-device', () => ({ modelName: 'Test phone' }));
jest.mock('@/constants/platform', () => ({ isStaticExport: false }));

type InitOptions = { enabled?: boolean; enableNative?: boolean };

function initOptions(): InitOptions {
  let options: InitOptions = {};
  jest.isolateModules(() => {
    require('@/sentry-init').initializeSentry();
    options = require('@sentry/react-native').init.mock.calls[0][0];
  });

  return options;
}

describe('Sentry in a development build', () => {
  const flag = process.env.EXPO_PUBLIC_SENTRY_IN_DEV;

  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_SENTRY_IN_DEV;
  });

  afterAll(() => {
    process.env.EXPO_PUBLIC_SENTRY_IN_DEV = flag;
  });

  it('sends nothing, so a hot reload never files an issue', () => {
    expect(initOptions().enabled).toBe(false);
  });

  it('keeps the native SDK from starting, because it ignores `enabled` and reports an ANR on its own', () => {
    expect(initOptions().enableNative).toBe(false);
  });

  it('sends when asked to, to try the reporting itself', () => {
    process.env.EXPO_PUBLIC_SENTRY_IN_DEV = '1';

    const options = initOptions();

    expect(options.enabled).toBe(true);
    expect(options.enableNative).toBe(true);
  });
});

describe('Sentry in a production build', () => {
  const globals = globalThis as { __DEV__?: boolean };
  const wasDev = globals.__DEV__;

  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_SENTRY_IN_DEV;
    globals.__DEV__ = false;
  });

  afterEach(() => {
    globals.__DEV__ = wasDev;
  });

  it('starts the JS and the native SDK', () => {
    const options = initOptions();

    expect(options.enabled).toBe(true);
    expect(options.enableNative).toBe(true);
  });
});
