import { SETTINGS } from '@/constants/settingDefinitions';

type ChangeListener = (state: string) => void;

const mockPlatform = { OS: 'ios' };
const mockListeners: ChangeListener[] = [];
const mockNativeModule: {
  current: {
    getAppIcon: jest.Mock<Promise<string | null>, []>;
    setAppIcon: jest.Mock<Promise<string | null>, [string | null]>;
  } | null;
} = { current: null };
const mockHandleError = jest.fn();
const mockShouldBadgeAppIcon = jest.fn<Promise<boolean>, []>();
const mockGetSetting = jest.fn<Promise<unknown>, [unknown]>();

jest.mock('react-native', () => ({
  Platform: mockPlatform,
  AppState: {
    addEventListener: (_event: string, listener: ChangeListener) => {
      mockListeners.push(listener);
      return { remove: jest.fn() };
    },
  },
}));
jest.mock('@/modules/theme-app-icon', () => ({
  get themeAppIconModule() {
    return mockNativeModule.current;
  },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: (setting: unknown) => mockGetSetting(setting),
  },
}));
jest.mock('@/services/supporter/supporterStore', () => ({
  shouldBadgeAppIcon: () => mockShouldBadgeAppIcon(),
}));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));

function loadService(): typeof import('../themeAppIcon') {
  let service: typeof import('../themeAppIcon') | undefined;
  jest.isolateModules(() => {
    service = require('../themeAppIcon');
  });
  return service!;
}

function nativeModule(current: string | null) {
  mockNativeModule.current = {
    getAppIcon: jest.fn().mockResolvedValue(current),
    setAppIcon: jest.fn().mockImplementation(async (name: string | null) => name),
  };
  return mockNativeModule.current;
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => {
  mockListeners.length = 0;
  mockHandleError.mockReset();
  mockShouldBadgeAppIcon.mockReset();
  mockShouldBadgeAppIcon.mockResolvedValue(false);
  mockGetSetting.mockReset();
  mockGetSetting.mockResolvedValue(null);
  mockNativeModule.current = null;
  mockPlatform.OS = 'ios';
});

describe('syncAppIconWithTheme', () => {
  it('does nothing where the native module is unavailable (web, Jest, old builds)', async () => {
    const { syncAppIconWithTheme } = loadService();

    await expect(syncAppIconWithTheme('kinetic-light')).resolves.toBe(false);
    expect(mockListeners).toHaveLength(0);
  });

  it('switches iOS immediately to the theme icon', async () => {
    const native = nativeModule(null);
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('kinetic-volt');

    expect(native.setAppIcon).toHaveBeenCalledWith('KineticVolt');
  });

  it('keeps the default icon for the system preference and the default theme', async () => {
    const native = nativeModule('KineticVolt');
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('system');
    expect(native.setAppIcon).toHaveBeenLastCalledWith(null);

    native.setAppIcon.mockClear();
    await syncAppIconWithTheme('kinetic-depth');
    expect(native.setAppIcon).toHaveBeenLastCalledWith(null);
  });

  it('never re-applies the icon already shown, which would trigger the iOS alert for nothing', async () => {
    const native = nativeModule('KineticShock');
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('kinetic-shock');

    expect(native.setAppIcon).not.toHaveBeenCalled();
  });

  it('defers the Android switch until the app is backgrounded, applying only the last pick', async () => {
    mockPlatform.OS = 'android';
    const native = nativeModule(null);
    const { syncAppIconWithTheme } = loadService();

    await expect(syncAppIconWithTheme('kinetic-light')).resolves.toBe(true);
    await syncAppIconWithTheme('kinetic-blush');
    expect(native.setAppIcon).not.toHaveBeenCalled();
    expect(mockListeners).toHaveLength(1);

    mockListeners[0]('inactive');
    await flush();
    expect(native.setAppIcon).not.toHaveBeenCalled();

    mockListeners[0]('background');
    await flush();
    expect(native.setAppIcon).toHaveBeenCalledTimes(1);
    expect(native.setAppIcon).toHaveBeenCalledWith('KineticBlush');

    mockListeners[0]('background');
    await flush();
    expect(native.setAppIcon).toHaveBeenCalledTimes(1);
  });

  it('reports a failed switch instead of throwing into the settings screen', async () => {
    const native = nativeModule(null);
    native.setAppIcon.mockRejectedValue(new Error('unsupported'));
    const { syncAppIconWithTheme } = loadService();

    await expect(syncAppIconWithTheme('kinetic-light')).resolves.toBe(false);
    expect(mockHandleError).toHaveBeenCalledWith(expect.any(Error), 'themeAppIcon.apply', {
      showSnackbar: false,
    });
  });

  it('uses the badged icon when the supporter badge is on, for a theme, the default theme and system', async () => {
    mockShouldBadgeAppIcon.mockResolvedValue(true);
    const native = nativeModule(null);
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('kinetic-volt');
    expect(native.setAppIcon).toHaveBeenLastCalledWith('KineticVoltSupporter');

    await syncAppIconWithTheme('kinetic-depth');
    expect(native.setAppIcon).toHaveBeenLastCalledWith('KineticDepthSupporter');

    await syncAppIconWithTheme('system');
    expect(native.setAppIcon).toHaveBeenLastCalledWith('KineticDepthSupporter');
  });

  it('uses the badged icon on Android too', async () => {
    mockPlatform.OS = 'android';
    mockShouldBadgeAppIcon.mockResolvedValue(true);
    nativeModule(null);
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('kinetic-light');
    expect(mockListeners).toHaveLength(1);
    const native = mockNativeModule.current!;
    mockListeners[0]('background');
    await flush();
    expect(native.setAppIcon).toHaveBeenCalledWith('KineticLightSupporter');
  });

  it('reports false on Android when the launcher already shows the wanted icon', async () => {
    mockPlatform.OS = 'android';
    nativeModule('KineticBlush');
    const { syncAppIconWithTheme } = loadService();

    await expect(syncAppIconWithTheme('kinetic-blush')).resolves.toBe(false);
  });

  it('reports true on Android when the launcher shows a different icon', async () => {
    mockPlatform.OS = 'android';
    nativeModule('KineticBlush');
    const { syncAppIconWithTheme } = loadService();

    await expect(syncAppIconWithTheme('kinetic-volt')).resolves.toBe(true);
  });

  it('picking A, then B, then A before backgrounding applies A, never B', async () => {
    mockPlatform.OS = 'android';
    const native = nativeModule(null);
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('kinetic-light');
    await syncAppIconWithTheme('kinetic-blush');
    await syncAppIconWithTheme('kinetic-light');
    mockListeners[0]('background');
    await flush();

    expect(native.setAppIcon).toHaveBeenCalledTimes(1);
    expect(native.setAppIcon).toHaveBeenCalledWith('KineticLight');
    expect(native.setAppIcon).not.toHaveBeenCalledWith('KineticBlush');
  });

  it('applies nothing when A is already shown and is picked again after B', async () => {
    mockPlatform.OS = 'android';
    const native = nativeModule('KineticLight');
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('kinetic-blush');
    await syncAppIconWithTheme('kinetic-light');
    mockListeners[0]('background');
    await flush();

    expect(native.setAppIcon).not.toHaveBeenCalledWith('KineticBlush');
    expect(native.setAppIcon).not.toHaveBeenCalled();
  });

  it('switches to the plated icon when plated is explicitly true on a non-retro theme', async () => {
    const native = nativeModule(null);
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('kinetic-depth', { plated: true });
    expect(native.setAppIcon).toHaveBeenLastCalledWith('KineticDepthPlated');

    await syncAppIconWithTheme('kinetic-volt', { plated: true });
    expect(native.setAppIcon).toHaveBeenLastCalledWith('KineticVoltPlated');

    await syncAppIconWithTheme('system', { plated: true });
    expect(native.setAppIcon).toHaveBeenLastCalledWith('KineticDepthPlated');
    expect(mockGetSetting).not.toHaveBeenCalled();
  });

  it('switches to the flat icon when plated is explicitly false on a retro theme', async () => {
    const native = nativeModule(null);
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('kinetic-retro', { plated: false });

    expect(native.setAppIcon).toHaveBeenCalledWith('KineticRetroFlat');
    expect(mockGetSetting).not.toHaveBeenCalled();
  });

  it('reads persisted themePlated when options are omitted, including with supporter badge', async () => {
    mockGetSetting.mockResolvedValue(true);
    mockShouldBadgeAppIcon.mockResolvedValue(true);
    const native = nativeModule(null);
    const { syncAppIconWithTheme } = loadService();

    await syncAppIconWithTheme('kinetic-depth');

    expect(mockGetSetting).toHaveBeenCalledWith(
      expect.objectContaining({ type: SETTINGS.themePlated.type })
    );
    expect(native.setAppIcon).toHaveBeenCalledWith('KineticDepthPlatedSupporter');
  });

  it('defers Android switches with plated icons until backgrounded', async () => {
    mockPlatform.OS = 'android';
    mockGetSetting.mockResolvedValue(true);
    const native = nativeModule(null);
    const { syncAppIconWithTheme } = loadService();

    await expect(syncAppIconWithTheme('kinetic-volt')).resolves.toBe(true);
    expect(native.setAppIcon).not.toHaveBeenCalled();

    mockListeners[0]('background');
    await flush();
    expect(native.setAppIcon).toHaveBeenCalledTimes(1);
    expect(native.setAppIcon).toHaveBeenCalledWith('KineticVoltPlated');
  });
});
