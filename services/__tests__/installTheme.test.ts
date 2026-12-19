import { INSTALL_THEME_KEY } from '@/constants/misc';
import { SETTINGS } from '@/constants/settingDefinitions';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    setInitialTheme: jest.fn(async () => true),
    set: jest.fn(async () => undefined),
  },
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const RETRO = 'utm_source=musclog&utm_medium=experiment&utm_campaign=retro_theme&utm_content=retro';
const ORGANIC = 'utm_source=google-play&utm_medium=organic';
const NEW_INSTALL = { theme: 'kinetic-scope', themePlated: true, themeBackground: true };

function launch({
  referrer = RETRO,
  stored = null as string | null,
  platform = 'android',
  colorScheme = 'dark',
}: {
  referrer?: string;
  stored?: string | null;
  platform?: string;
  colorScheme?: 'dark' | 'light' | null | undefined;
} = {}) {
  jest.resetModules();
  const rn = require('react-native');
  rn.Platform.OS = platform;
  jest.spyOn(rn.Appearance, 'getColorScheme').mockReturnValue(colorScheme);
  const storage = require('@react-native-async-storage/async-storage');
  const application = require('expo-application');
  storage.getItem.mockResolvedValue(stored);
  application.getInstallReferrerAsync.mockResolvedValue(referrer);

  return {
    service: require('@/services/installTheme') as typeof import('@/services/installTheme'),
    storage,
    application,
    settings: require('@/database/services/SettingsService').SettingsService,
    handleError: require('@/utils/handleError').handleError as jest.Mock,
  };
}

describe('install theme', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it.each([
    ['dark', 'kinetic-retro'],
    ['light', 'kinetic-retro-light'],
    [null, 'kinetic-retro'],
  ] as const)(
    'when colorScheme is %s, selects %s from the install referrer, stores, and persists it',
    async (colorScheme, expectedTheme) => {
      const { service, storage, settings } = launch({ colorScheme });

      await service.resolveInstallTheme();

      expect(service.getInstallLook()).toEqual({ theme: expectedTheme });
      expect(storage.setItem).toHaveBeenCalledWith(INSTALL_THEME_KEY, expectedTheme);

      await service.persistInstallTheme();

      expect(settings.setInitialTheme).toHaveBeenCalledWith(expectedTheme);
    }
  );

  it('stores a decision of no theme for an ordinary install', async () => {
    const { service, storage } = launch({ referrer: ORGANIC });

    await service.resolveInstallTheme();

    expect(service.getInstallLook()).toEqual(NEW_INSTALL);
    expect(storage.setItem).toHaveBeenCalledWith(INSTALL_THEME_KEY, 'none');
  });

  it.each([
    ['kinetic-retro', { theme: 'kinetic-retro' }],
    ['kinetic-retro-light', { theme: 'kinetic-retro-light' }],
    ['none', NEW_INSTALL],
    ['a-removed-theme', NEW_INSTALL],
  ])('keeps the stored decision %s without reading the referrer again', async (stored, look) => {
    const { service, storage, application } = launch({ stored });

    await service.resolveInstallTheme();

    expect(service.getInstallLook()).toEqual(look);
    expect(application.getInstallReferrerAsync).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('keeps the default and stores nothing when the referrer cannot be read', async () => {
    const { service, storage, application, handleError } = launch();
    application.getInstallReferrerAsync.mockRejectedValue(new Error('no Play Store'));

    await service.resolveInstallTheme();

    expect(service.getInstallLook()).toEqual(NEW_INSTALL);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(handleError).not.toHaveBeenCalled();
  });

  it('gives up on a referrer service that never answers', async () => {
    jest.useFakeTimers();
    const { service, application, storage } = launch();
    application.getInstallReferrerAsync.mockReturnValue(new Promise(() => {}));
    const resolved = service.resolveInstallTheme();

    await jest.advanceTimersByTimeAsync(3000);
    await resolved;

    expect(service.getInstallLook()).toEqual(NEW_INSTALL);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('reads no referrer outside Android', async () => {
    const { service, storage, application } = launch({ platform: 'ios' });

    await service.resolveInstallTheme();

    expect(storage.getItem).not.toHaveBeenCalled();
    expect(application.getInstallReferrerAsync).not.toHaveBeenCalled();
    expect(service.getInstallLook()).toEqual(NEW_INSTALL);
  });

  it('gives no first-frame look when setup is not awaited', () => {
    const { service } = launch();

    expect(service.getInstallLook()).toEqual({});
  });

  it('starts a new install on Scope with plates and background', async () => {
    const { service, settings } = launch({ referrer: ORGANIC });

    await service.persistNewInstallLook();

    expect(settings.setInitialTheme).toHaveBeenCalledWith('kinetic-scope');
    expect(settings.set.mock.calls).toEqual([
      [expect.objectContaining({ type: SETTINGS.themePlated.type }), true],
      [expect.objectContaining({ type: SETTINGS.themeBackground.type }), true],
    ]);
  });

  it('leaves plates and background alone when a theme is already stored', async () => {
    const { service, settings } = launch();
    settings.setInitialTheme.mockResolvedValue(false);

    await service.persistNewInstallLook();

    expect(settings.set).not.toHaveBeenCalled();
  });

  it('reports a failed new-install write without throwing', async () => {
    const failure = new Error('database closed');
    const { service, settings, handleError } = launch();
    settings.setInitialTheme.mockRejectedValue(failure);

    await expect(service.persistNewInstallLook()).resolves.toBeUndefined();
    expect(handleError).toHaveBeenCalledWith(failure, 'installTheme.persistNewInstallLook', {
      showSnackbar: false,
    });
  });

  it('writes nothing for an ordinary install', async () => {
    const { service, settings } = launch({ referrer: ORGANIC });
    await service.resolveInstallTheme();

    await service.persistInstallTheme();

    expect(settings.setInitialTheme).not.toHaveBeenCalled();
  });

  it('writes the theme a retro install selected', async () => {
    const { service, settings } = launch();
    await service.resolveInstallTheme();

    await service.persistInstallTheme();

    expect(settings.setInitialTheme).toHaveBeenCalledWith('kinetic-retro');
  });

  it('reports a failed write without throwing', async () => {
    const failure = new Error('database closed');
    const { service, settings, handleError } = launch();
    settings.setInitialTheme.mockRejectedValue(failure);
    await service.resolveInstallTheme();

    await expect(service.persistInstallTheme()).resolves.toBeUndefined();
    expect(handleError).toHaveBeenCalledWith(failure, 'installTheme.persist', {
      showSnackbar: false,
    });
  });
});
