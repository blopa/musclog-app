import { INSTALL_THEME_KEY } from '@/constants/misc';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
}));

jest.mock('@/database/services/appearanceSettings', () => ({
  setInitialAppearance: jest.fn(async () => undefined),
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
    setInitialAppearance: jest.requireMock('@/database/services/appearanceSettings')
      .setInitialAppearance,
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
      const { service, storage, setInitialAppearance } = launch({ colorScheme });

      await service.resolveInstallTheme();

      expect(service.getInstallLook()).toEqual({ theme: expectedTheme });
      expect(storage.setItem).toHaveBeenCalledWith(INSTALL_THEME_KEY, expectedTheme);

      await service.persistInstallTheme({ freshInstall: true });

      expect(setInitialAppearance).toHaveBeenCalledTimes(1);
      expect(setInitialAppearance).toHaveBeenCalledWith(expectedTheme);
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
    const { service, setInitialAppearance } = launch({ referrer: ORGANIC });
    await service.resolveInstallTheme();
    await service.persistInstallTheme({ freshInstall: true });

    expect(setInitialAppearance).toHaveBeenCalledTimes(1);
    expect(setInitialAppearance).toHaveBeenCalledWith({
      preference: 'kinetic-scope',
      plated: true,
      background: true,
    });
  });

  it('reports a failed new-install write without throwing', async () => {
    const failure = new Error('database closed');
    const { service, handleError, setInitialAppearance } = launch({ referrer: ORGANIC });
    await service.resolveInstallTheme();
    setInitialAppearance.mockRejectedValueOnce(failure);

    await expect(service.persistInstallTheme({ freshInstall: true })).resolves.toBeUndefined();
    expect(handleError).toHaveBeenCalledWith(failure, 'installTheme.persist', {
      showSnackbar: false,
    });
  });

  it('leaves existing installs without a referrer alone', async () => {
    const { service, setInitialAppearance } = launch({ referrer: ORGANIC });
    await service.resolveInstallTheme();

    await service.persistInstallTheme({ freshInstall: false });

    expect(setInitialAppearance).not.toHaveBeenCalled();
  });

  it('still checks for a referrer when resuming onboarding after seeding', async () => {
    const { service, setInitialAppearance } = launch();
    await service.resolveInstallTheme();

    await service.persistInstallTheme({ freshInstall: false });

    expect(setInitialAppearance).toHaveBeenCalledWith('kinetic-retro');
  });

  it('does not fall back to the default look when a fresh install referrer write fails', async () => {
    const { service, handleError, setInitialAppearance } = launch();
    const failure = new Error('database closed');
    await service.resolveInstallTheme();
    setInitialAppearance.mockRejectedValueOnce(failure);

    await expect(service.persistInstallTheme({ freshInstall: true })).resolves.toBeUndefined();

    expect(handleError).toHaveBeenCalledWith(failure, 'installTheme.persist', {
      showSnackbar: false,
    });
    expect(setInitialAppearance).toHaveBeenCalledTimes(1);
    expect(setInitialAppearance).toHaveBeenCalledWith('kinetic-retro');
  });
});
