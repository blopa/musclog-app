// Jest runs with `__DEV__` on, so this is the development build.
const mockPlatform: { OS: string } = { OS: 'ios' };
const mockDevice = { modelName: 'Test phone', isDevice: true };

jest.mock('react-native', () => ({ Platform: mockPlatform }));
jest.mock('@sentry/react-native', () => ({ init: jest.fn(), close: jest.fn() }));
jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.0.0' }));
jest.mock('expo-device', () => mockDevice);
jest.mock('@/constants/platform', () => ({ isStaticExport: false }));

type InitOptions = { enabled?: boolean; enableNative?: boolean; environment?: string };

function initOptions(): InitOptions {
  let options: InitOptions = {};
  jest.isolateModules(() => {
    require('@/sentry-init').initializeSentry();
    options = require('@sentry/react-native').init.mock.calls[0][0];
  });

  return options;
}

function restoreEnv(key: string, saved: string | undefined) {
  if (saved === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = saved;
  }
}

function setWindowLocation(location: Partial<Location> | undefined) {
  (globalThis as { window?: { location?: Partial<Location> } }).window =
    location === undefined ? {} : { location };
}

describe('Sentry in a development build', () => {
  const savedSentryInDev = process.env.EXPO_PUBLIC_SENTRY_IN_DEV;
  const savedScreenshotMode = process.env.EXPO_PUBLIC_SCREENSHOT_MODE;

  beforeEach(() => {
    mockPlatform.OS = 'ios';
    delete process.env.EXPO_PUBLIC_SENTRY_IN_DEV;
    delete process.env.EXPO_PUBLIC_SCREENSHOT_MODE;
  });

  afterAll(() => {
    restoreEnv('EXPO_PUBLIC_SENTRY_IN_DEV', savedSentryInDev);
    restoreEnv('EXPO_PUBLIC_SCREENSHOT_MODE', savedScreenshotMode);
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
    expect(options.environment).toBe('development');
  });
});

describe('Sentry in a production build', () => {
  const globals = globalThis as { __DEV__?: boolean; window?: unknown };
  const wasDev = globals.__DEV__;
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
  const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const savedSentryInDev = process.env.EXPO_PUBLIC_SENTRY_IN_DEV;
  const savedScreenshotMode = process.env.EXPO_PUBLIC_SCREENSHOT_MODE;

  beforeEach(() => {
    mockPlatform.OS = 'ios';
    mockDevice.isDevice = true;
    delete process.env.EXPO_PUBLIC_SENTRY_IN_DEV;
    delete process.env.EXPO_PUBLIC_SCREENSHOT_MODE;
    globals.__DEV__ = false;
  });

  afterEach(() => {
    mockPlatform.OS = 'ios';
    globals.__DEV__ = wasDev;
    restoreEnv('EXPO_PUBLIC_SENTRY_IN_DEV', savedSentryInDev);
    restoreEnv('EXPO_PUBLIC_SCREENSHOT_MODE', savedScreenshotMode);
    if (hadWindow && originalWindowDescriptor) {
      Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
    } else {
      delete globals.window;
    }
  });

  it('starts the JS and the native SDK', () => {
    const options = initOptions();

    expect(options.enabled).toBe(true);
    expect(options.enableNative).toBe(true);
    expect(options.environment).toBe('production');
  });

  it('sends nothing from an iOS simulator, which no store build can run on', () => {
    mockDevice.isDevice = false;

    const options = initOptions();

    expect(options.enabled).toBe(false);
    expect(options.enableNative).toBe(false);
    expect(options.environment).toBe('development');
  });

  it('stays on for an Android emulator, where people do run released builds', () => {
    mockPlatform.OS = 'android';
    mockDevice.isDevice = false;

    expect(initOptions().enabled).toBe(true);
  });

  it.each(['android', 'ios'])(
    'stays enabled on %s when window is undefined or has no location',
    (os) => {
      mockPlatform.OS = os;
      delete globals.window;

      let options = initOptions();
      expect(options.enabled).toBe(true);
      expect(options.enableNative).toBe(true);
      expect(options.environment).toBe('production');

      setWindowLocation(undefined);
      options = initOptions();
      expect(options.enabled).toBe(true);
      expect(options.enableNative).toBe(true);
      expect(options.environment).toBe('production');
    }
  );

  describe('on web', () => {
    beforeEach(() => {
      mockPlatform.OS = 'web';
    });

    it.each([
      { label: 'localhost', location: { protocol: 'http:', hostname: 'localhost' } },
      { label: 'sub.localhost', location: { protocol: 'http:', hostname: 'sub.localhost' } },
      { label: '127.0.0.1', location: { protocol: 'http:', hostname: '127.0.0.1' } },
      { label: '127.0.1.1', location: { protocol: 'http:', hostname: '127.0.1.1' } },
      { label: '::1', location: { protocol: 'http:', hostname: '::1' } },
      { label: '[::1]', location: { protocol: 'http:', hostname: '[::1]' } },
      { label: '0.0.0.0', location: { protocol: 'http:', hostname: '0.0.0.0' } },
      { label: 'file: protocol', location: { protocol: 'file:', hostname: '' } },
    ])('disables Sentry on $label', ({ location }) => {
      setWindowLocation(location);

      const options = initOptions();

      expect(options.enabled).toBe(false);
      expect(options.enableNative).toBe(false);
      expect(options.environment).toBe('development');
    });

    it('disables Sentry in screenshot builds even on a non-local host', () => {
      setWindowLocation({ protocol: 'https:', hostname: 'musclog.app' });
      process.env.EXPO_PUBLIC_SCREENSHOT_MODE = '1';

      const options = initOptions();

      expect(options.enabled).toBe(false);
      expect(options.enableNative).toBe(false);
      expect(options.environment).toBe('development');
    });

    it('enables Sentry in production on musclog.app when screenshot mode is unset', () => {
      setWindowLocation({ protocol: 'https:', hostname: 'musclog.app' });

      const options = initOptions();

      expect(options.enabled).toBe(true);
      expect(options.enableNative).toBe(true);
      expect(options.environment).toBe('production');
    });

    it('enables Sentry as development on localhost when EXPO_PUBLIC_SENTRY_IN_DEV is 1', () => {
      setWindowLocation({ protocol: 'http:', hostname: 'localhost', port: '8081' });
      process.env.EXPO_PUBLIC_SENTRY_IN_DEV = '1';

      const options = initOptions();

      expect(options.enabled).toBe(true);
      expect(options.enableNative).toBe(true);
      expect(options.environment).toBe('development');
    });
  });
});
