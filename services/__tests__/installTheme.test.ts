import { INSTALL_THEME_KEY } from '@/constants/misc';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { setInitialTheme: jest.fn(async () => undefined) },
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const RETRO = 'utm_source=musclog&utm_medium=experiment&utm_campaign=retro_theme&utm_content=retro';
const ORGANIC = 'utm_source=google-play&utm_medium=organic';

function launch({
  referrer = RETRO,
  stored = null as string | null,
  platform = 'android',
}: { referrer?: string; stored?: string | null; platform?: string } = {}) {
  jest.resetModules();
  require('react-native').Platform.OS = platform;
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

  it('selects the retro theme from the install referrer and stores the decision', async () => {
    const { service, storage } = launch();

    await service.resolveInstallTheme();

    expect(service.getInstallTheme()).toBe('kinetic-retro');
    expect(storage.setItem).toHaveBeenCalledWith(INSTALL_THEME_KEY, 'kinetic-retro');
  });

  it('stores a decision of no theme for an ordinary install', async () => {
    const { service, storage } = launch({ referrer: ORGANIC });

    await service.resolveInstallTheme();

    expect(service.getInstallTheme()).toBeNull();
    expect(storage.setItem).toHaveBeenCalledWith(INSTALL_THEME_KEY, 'none');
  });

  it.each([
    ['kinetic-retro', 'kinetic-retro'],
    ['none', null],
    ['a-removed-theme', null],
  ])('keeps the stored decision %s without reading the referrer again', async (stored, theme) => {
    const { service, storage, application } = launch({ stored });

    await service.resolveInstallTheme();

    expect(service.getInstallTheme()).toBe(theme);
    expect(application.getInstallReferrerAsync).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('keeps the default and stores nothing when the referrer cannot be read', async () => {
    const { service, storage, application, handleError } = launch();
    application.getInstallReferrerAsync.mockRejectedValue(new Error('no Play Store'));

    await service.resolveInstallTheme();

    expect(service.getInstallTheme()).toBeNull();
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

    expect(service.getInstallTheme()).toBeNull();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('does nothing outside Android', async () => {
    const { service, storage, application } = launch({ platform: 'ios' });

    await service.resolveInstallTheme();

    expect(storage.getItem).not.toHaveBeenCalled();
    expect(application.getInstallReferrerAsync).not.toHaveBeenCalled();
    expect(service.getInstallTheme()).toBeNull();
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
