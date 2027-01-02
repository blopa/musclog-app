import { loadBootLanguages } from '@/lang/bootLanguages';
import { setInitialLanguage } from '@/lang/languagePacks';
import { loadLanguagePacks } from '@/lang/packSource';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'fr-FR' }],
}));

jest.mock('@/constants/misc', () => ({ ONBOARDING_COMPLETED: 'onboardingCompleted' }));

jest.mock('@/lang/languagePacks', () => ({
  setInitialLanguage: jest.fn(),
}));

jest.mock('@/lang/packSource', () => ({
  LANGUAGE_TAGS: ['de-DE', 'en-US', 'fr-FR'],
  loadLanguagePacks: jest.fn(),
}));

const loadMock = loadLanguagePacks as jest.MockedFunction<typeof loadLanguagePacks>;
const initialMock = setInitialLanguage as jest.MockedFunction<typeof setInitialLanguage>;
const noWait = () => Promise.resolve();

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('loadBootLanguages', () => {
  it('retries a failed download and then resolves', async () => {
    loadMock
      .mockRejectedValueOnce(new Error('network'))
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(undefined);

    await expect(loadBootLanguages('/es/faq', { wait: noWait })).resolves.toBeUndefined();

    expect(loadMock).toHaveBeenCalledTimes(3);
    expect(initialMock).toHaveBeenLastCalledWith('es-ES');
  });

  it('waits a little longer before each retry', async () => {
    const wait = jest.fn(noWait);
    loadMock.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(undefined);

    await loadBootLanguages('/es/faq', { wait });

    expect(wait).toHaveBeenCalledTimes(1);
    expect(wait.mock.calls[0][0]).toBeGreaterThan(0);
  });

  it('falls back to English on a website path when every attempt fails', async () => {
    loadMock.mockRejectedValue(new Error('network'));

    await expect(loadBootLanguages('/es/faq', { wait: noWait })).resolves.toBeUndefined();

    expect(loadMock).toHaveBeenCalledTimes(3);
    expect(initialMock).toHaveBeenLastCalledWith('en-US');
  });

  it('does not start the app on an app path when every attempt fails', async () => {
    loadMock.mockRejectedValue(new Error('network'));

    await expect(loadBootLanguages('/app/workouts', { wait: noWait })).rejects.toThrow('network');

    expect(loadMock).toHaveBeenCalledTimes(3);
    expect(loadMock.mock.calls[0][0]).toEqual(['de-DE', 'en-US', 'fr-FR']);
  });
});
