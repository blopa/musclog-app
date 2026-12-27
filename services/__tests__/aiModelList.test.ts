import { SETTINGS } from '@/constants/settingDefinitions';
import { AUTO_UPDATE_AI_MODELS_SETTING_TYPE } from '@/constants/settings';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const NOW = 1_800_000_000_000;
const STORAGE_KEY = 'aiModelList';
const NEXT_CHECK_KEY = 'aiModelListNextCheck';
const URL = 'https://musclog.app/data/ai-models/v1.json';

describe('services/aiModelList', () => {
  let storage: Record<string, string>;
  let settings: { autoUpdate: boolean; keys: { gemini: string; openai: string; claude: string } };
  let aiModelList: typeof import('@/services/aiModelList');
  let utilsList: typeof import('@/utils/aiModelList');
  let reportMessage: jest.Mock;
  let handleError: jest.Mock;
  let fetchMock: jest.Mock;
  let waitForDbReady: jest.Mock;
  let settingsService: {
    get: jest.Mock;
  };
  let asyncStorage: {
    getItem: jest.Mock;
    setItem: jest.Mock;
  };
  const originalScreenshotMode = process.env.EXPO_PUBLIC_SCREENSHOT_MODE;

  function newerText(revisionOffset = 1): string {
    const bundled = utilsList.BUNDLED_AI_MODEL_LIST;
    return JSON.stringify({ ...bundled, revision: bundled.revision + revisionOffset });
  }

  function readsOf(type: string) {
    return settingsService.get.mock.calls.filter(([definition]) => definition.type === type).length;
  }

  function setNow(time: number) {
    jest.spyOn(Date, 'now').mockReturnValue(time);
  }

  function okResponse(text: string) {
    return { ok: true, text: jest.fn().mockResolvedValue(text) };
  }

  beforeEach(() => {
    jest.resetModules();
    storage = {};
    settings = {
      autoUpdate: true,
      keys: { gemini: 'g-key', openai: '', claude: '' },
    };
    asyncStorage = {
      getItem: jest.fn(async (key: string) => (key in storage ? storage[key] : null)),
      setItem: jest.fn(async (key: string, value: string) => {
        storage[key] = value;
      }),
    };
    jest.doMock('@react-native-async-storage/async-storage', () => asyncStorage);
    settingsService = {
      get: jest.fn(async (definition: { type: string }) => {
        switch (definition.type) {
          case AUTO_UPDATE_AI_MODELS_SETTING_TYPE:
            return settings.autoUpdate;
          case SETTINGS.googleGeminiApiKey.type:
            return settings.keys.gemini;
          case SETTINGS.openAiApiKey.type:
            return settings.keys.openai;
          case SETTINGS.claudeApiKey.type:
            return settings.keys.claude;
          default:
            return true;
        }
      }),
    };
    jest.doMock('@/database/services/SettingsService', () => ({
      SettingsService: settingsService,
    }));
    waitForDbReady = jest.fn().mockResolvedValue(undefined);
    jest.doMock('@/database/dbReady', () => ({
      waitForDbReady,
    }));
    reportMessage = jest.fn();
    jest.doMock('@/utils/sentry', () => ({ reportMessage }));
    handleError = jest.fn();
    jest.doMock('@/utils/handleError', () => ({ handleError }));
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    setNow(NOW);

    aiModelList = require('@/services/aiModelList');
    utilsList = require('@/utils/aiModelList');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (originalScreenshotMode === undefined) {
      delete process.env.EXPO_PUBLIC_SCREENSHOT_MODE;
    } else {
      process.env.EXPO_PUBLIC_SCREENSHOT_MODE = originalScreenshotMode;
    }
  });

  it('makes no request when the setting is off', async () => {
    settings.autoUpdate = false;

    await aiModelList.refreshAiModelList();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('makes no request when no Gemini, OpenAI or Claude key is saved', async () => {
    settings.keys = { gemini: '   ', openai: '', claude: ' ' };

    await aiModelList.refreshAiModelList();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('downloads a newer list, stores it and applies it', async () => {
    const text = newerText();
    fetchMock.mockResolvedValue(okResponse(text));

    await aiModelList.refreshAiModelList();

    expect(fetchMock).toHaveBeenCalledWith(URL, expect.anything());
    expect(storage[STORAGE_KEY]).toBe(text);
    expect(utilsList.getAiModelList().revision).toBe(utilsList.BUNDLED_AI_MODEL_LIST.revision + 1);
  });

  it('makes at most one request in 24 hours', async () => {
    fetchMock.mockResolvedValue(okResponse(newerText()));

    await aiModelList.refreshAiModelList();
    setNow(NOW + HOUR_MS);
    await aiModelList.refreshAiModelList();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    setNow(NOW + DAY_MS + 1);
    await aiModelList.refreshAiModelList();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries a failed request after one hour, keeps the current list and reports nothing', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));

    await aiModelList.refreshAiModelList();

    expect(utilsList.getAiModelList()).toBe(utilsList.BUNDLED_AI_MODEL_LIST);
    expect(reportMessage).not.toHaveBeenCalled();

    setNow(NOW + HOUR_MS - 1);
    await aiModelList.refreshAiModelList();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    setNow(NOW + HOUR_MS);
    fetchMock.mockResolvedValueOnce(okResponse(newerText()));
    await aiModelList.refreshAiModelList();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('treats a response that is not ok as a failed request', async () => {
    fetchMock.mockResolvedValue({ ok: false, text: jest.fn() });

    await aiModelList.refreshAiModelList();

    expect(utilsList.getAiModelList()).toBe(utilsList.BUNDLED_AI_MODEL_LIST);
    expect(storage[STORAGE_KEY]).toBeUndefined();
    expect(reportMessage).not.toHaveBeenCalled();
    expect(storage[NEXT_CHECK_KEY]).toBe(String(NOW + HOUR_MS));
  });

  it('reports an unreadable list and keeps the current one', async () => {
    fetchMock.mockResolvedValue(okResponse('{"revision": "soon"}'));

    await aiModelList.refreshAiModelList();

    expect(reportMessage).toHaveBeenCalledWith('ai-model-list-unusable');
    expect(utilsList.getAiModelList()).toBe(utilsList.BUNDLED_AI_MODEL_LIST);
    expect(storage[STORAGE_KEY]).toBeUndefined();
  });

  it('does not store a list that is not newer than the current one', async () => {
    fetchMock.mockResolvedValue(okResponse(newerText(0)));

    await aiModelList.refreshAiModelList();

    expect(storage[STORAGE_KEY]).toBeUndefined();
    expect(utilsList.getAiModelList()).toBe(utilsList.BUNDLED_AI_MODEL_LIST);
  });

  it('applies a stored downloaded list even while the setting is off, without a request', async () => {
    storage[STORAGE_KEY] = newerText();
    settings.autoUpdate = false;

    await aiModelList.loadStoredAiModelList();

    expect(utilsList.getAiModelList().revision).toBe(utilsList.BUNDLED_AI_MODEL_LIST.revision + 1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('never rejects, even when storage throws', async () => {
    asyncStorage.getItem.mockRejectedValue(new Error('storage down'));

    await expect(aiModelList.refreshAiModelList()).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(handleError).toHaveBeenCalled();
  });

  it('makes no request in screenshot mode, and restores the environment afterwards', async () => {
    process.env.EXPO_PUBLIC_SCREENSHOT_MODE = '1';

    await aiModelList.refreshAiModelList();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(process.env.EXPO_PUBLIC_SCREENSHOT_MODE).toBe('1');
  });

  it('does not re-query DB or decrypt keys on a second foreground resume for non-BYOK users', async () => {
    settings.keys = { gemini: '', openai: '', claude: '' };

    await aiModelList.refreshAiModelList();
    expect(waitForDbReady).toHaveBeenCalledTimes(1);
    expect(readsOf(SETTINGS.googleGeminiApiKey.type)).toBe(1);
    expect(readsOf(SETTINGS.openAiApiKey.type)).toBe(1);
    expect(readsOf(SETTINGS.claudeApiKey.type)).toBe(1);
    expect(storage[NEXT_CHECK_KEY]).toBe(String(NOW + DAY_MS));
    const readsAfterFirst = settingsService.get.mock.calls.length;

    setNow(NOW + HOUR_MS);
    await aiModelList.refreshAiModelList();

    expect(waitForDbReady).toHaveBeenCalledTimes(1);
    expect(settingsService.get).toHaveBeenCalledTimes(readsAfterFirst);
    expect(readsOf(SETTINGS.googleGeminiApiKey.type)).toBe(1);
    expect(readsOf(SETTINGS.openAiApiKey.type)).toBe(1);
    expect(readsOf(SETTINGS.claudeApiKey.type)).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('recovers loadStoredAiModelList after a transient AsyncStorage failure', async () => {
    storage[STORAGE_KEY] = newerText();
    asyncStorage.getItem.mockRejectedValueOnce(new Error('transient storage error'));

    await aiModelList.loadStoredAiModelList();
    expect(handleError).toHaveBeenCalledTimes(1);
    expect(utilsList.getAiModelList()).toBe(utilsList.BUNDLED_AI_MODEL_LIST);

    await aiModelList.loadStoredAiModelList();
    expect(utilsList.getAiModelList().revision).toBe(utilsList.BUNDLED_AI_MODEL_LIST.revision + 1);
  });

  it('runs a fresh forced refresh even when a non-BYOK cooldown is active', async () => {
    settings.keys = { gemini: '', openai: '', claude: '' };
    await aiModelList.refreshAiModelList();
    expect(storage[NEXT_CHECK_KEY]).toBe(String(NOW + DAY_MS));
    expect(fetchMock).not.toHaveBeenCalled();

    settings.keys.gemini = 'g-key';
    const text = newerText();
    fetchMock.mockResolvedValueOnce(okResponse(text));
    setNow(NOW + 1000);

    await aiModelList.refreshAiModelList({ force: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(storage[STORAGE_KEY]).toBe(text);
    expect(utilsList.getAiModelList().revision).toBe(utilsList.BUNDLED_AI_MODEL_LIST.revision + 1);
  });

  it('waits for an in-flight non-forced refresh and runs a fresh forced pass', async () => {
    settings.keys = { gemini: '', openai: '', claude: '' };
    let releaseCooldownWrite!: () => void;
    let markCooldownWriteStarted!: () => void;
    const cooldownWriteStarted = new Promise<void>((resolve) => {
      markCooldownWriteStarted = resolve;
    });
    asyncStorage.setItem.mockImplementationOnce(async (key: string, value: string) => {
      markCooldownWriteStarted();
      await new Promise<void>((resolve) => {
        releaseCooldownWrite = resolve;
      });
      storage[key] = value;
    });

    const first = aiModelList.refreshAiModelList();
    await cooldownWriteStarted;

    settings.keys.gemini = 'g-key';
    const text = newerText();
    fetchMock.mockResolvedValueOnce(okResponse(text));
    const forced = aiModelList.refreshAiModelList({ force: true });

    releaseCooldownWrite();
    await Promise.all([first, forced]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(storage[STORAGE_KEY]).toBe(text);
    expect(utilsList.getAiModelList().revision).toBe(utilsList.BUNDLED_AI_MODEL_LIST.revision + 1);
  });
});
