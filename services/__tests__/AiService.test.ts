import {
  CLAUDE_MODELS,
  DEFAULT_CLAUDE_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  OPENAI_MODELS,
} from '@/constants/ai';
import {
  CLAUDE_MODEL_SETTING_TYPE,
  ENABLE_CLAUDE_SETTING_TYPE,
  GOOGLE_GEMINI_MODEL_SETTING_TYPE,
  OPENAI_MODEL_SETTING_TYPE,
} from '@/constants/settings';
import { applyDownloadedAiModelList, BUNDLED_AI_MODEL_LIST } from '@/utils/aiModelList';

import AiService from '../AiService';

jest.mock('@/services/aiModelList', () => ({
  loadStoredAiModelList: jest.fn().mockResolvedValue(undefined),
}));

const mockSettings: Record<string, jest.Mock> = {};
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: new Proxy({}, { get: (_t, name: string) => mockSettings[name] }),
}));
jest.mock('@/services/GatewayService', () => ({
  GatewayService: {
    buildGatewayConfig: jest.fn((language: string) => ({ provider: 'gateway', language })),
  },
}));
jest.mock('@/utils/musclogGatewayAvailability', () => ({
  effectiveUseMusclogGateway: (v: boolean) => v,
}));
jest.mock('@/services/localModels/onDeviceStatusStore', () => {
  const mockStatus = {
    initialized: true,
    engine: 'apple',
    state: 'ready',
    appleState: 'ready',
    progress: null,
    capabilities: { engine: 'apple', vision: false, contextChars: 4500 },
    updateAvailable: false,
  };

  return {
    refreshOnDeviceStatus: jest.fn().mockResolvedValue(mockStatus),
    getOnDeviceStatusSnapshot: () => mockStatus,
    subscribeOnDeviceStatus: () => () => undefined,
  };
});
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

function setSettings(values: Record<string, unknown>, definitions: Record<string, unknown> = {}) {
  const stored = { [ENABLE_CLAUDE_SETTING_TYPE]: false, ...definitions };
  mockSettings.get = jest.fn(async (definition: { type: string; defaultValue: unknown }) =>
    definition.type in stored ? stored[definition.type] : definition.defaultValue
  );
  mockSettings.set = jest.fn().mockResolvedValue(undefined);
  const defaults: Record<string, unknown> = {
    getUseMusclogFreeTier: false,
    getUseOnDeviceAi: false,
    getEnableLocalLlm: false,
    getLocalLlmBaseUrl: '',
    getLocalLlmApiKey: '',
    getLocalLlmHeaders: '',
    getLocalLlmModel: '',
    getEnableGoogleGemini: false,
    getGoogleGeminiApiKey: '',
    getGoogleGeminiModel: '',
    getEnableOpenAi: false,
    getOpenAiApiKey: '',
    getOpenAiModel: '',
    getClaudeApiKey: '',
    getLanguage: 'en-US',
    ...values,
  };
  for (const [name, value] of Object.entries(defaults)) {
    mockSettings[name] = jest.fn().mockResolvedValue(value);
  }
}

describe('AiService.getAiConfig stored models', () => {
  afterEach(() => {
    applyDownloadedAiModelList(null);
  });

  it('uses the default for an unsupported stored Gemini model and does not save it', async () => {
    setSettings(
      {
        getEnableGoogleGemini: true,
        getGoogleGeminiApiKey: 'g',
      },
      { [GOOGLE_GEMINI_MODEL_SETTING_TYPE]: 'gemini-3-pro-preview' }
    );
    mockSettings.setGoogleGeminiModel = jest.fn().mockResolvedValue(undefined);

    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'gemini',
      model: DEFAULT_GEMINI_MODEL,
    });
    expect(mockSettings.setGoogleGeminiModel).not.toHaveBeenCalled();
    expect(mockSettings.set).not.toHaveBeenCalled();
  });

  it('uses the default for an unsupported stored OpenAI model and does not save it', async () => {
    setSettings(
      {
        getEnableOpenAi: true,
        getOpenAiApiKey: 'o',
      },
      { [OPENAI_MODEL_SETTING_TYPE]: 'gpt-4o' }
    );
    mockSettings.setOpenAiModel = jest.fn().mockResolvedValue(undefined);

    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'openai',
      model: DEFAULT_OPENAI_MODEL,
    });
    expect(mockSettings.setOpenAiModel).not.toHaveBeenCalled();
    expect(mockSettings.set).not.toHaveBeenCalled();
  });

  it('keeps and does not rewrite a supported stored model', async () => {
    setSettings(
      {
        getEnableOpenAi: true,
        getOpenAiApiKey: 'o',
      },
      { [OPENAI_MODEL_SETTING_TYPE]: OPENAI_MODELS.GPT_6_3_ASTRA.value }
    );
    mockSettings.setOpenAiModel = jest.fn();
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ model: 'gpt-6.3-astra' });
    expect(mockSettings.setOpenAiModel).not.toHaveBeenCalled();
  });

  it('uses a stored model that only a downloaded list contains', async () => {
    applyDownloadedAiModelList({
      ...BUNDLED_AI_MODEL_LIST,
      revision: BUNDLED_AI_MODEL_LIST.revision + 1,
      openai: {
        default: BUNDLED_AI_MODEL_LIST.openai.default,
        models: [...BUNDLED_AI_MODEL_LIST.openai.models, 'gpt-7-x'],
      },
    });
    setSettings(
      {
        getEnableOpenAi: true,
        getOpenAiApiKey: 'o',
      },
      { [OPENAI_MODEL_SETTING_TYPE]: 'gpt-7-x' }
    );
    mockSettings.setOpenAiModel = jest.fn();

    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'openai',
      model: 'gpt-7-x',
    });
    expect(mockSettings.setOpenAiModel).not.toHaveBeenCalled();
  });
});

describe('AiService.getAiConfig', () => {
  it('prefers the gateway over every other provider', async () => {
    setSettings({
      getUseMusclogFreeTier: true,
      getEnableGoogleGemini: true,
      getGoogleGeminiApiKey: 'g',
    });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ provider: 'gateway' });
  });

  it('then on-device, then local, then Gemini, then OpenAI', async () => {
    setSettings({
      getUseOnDeviceAi: true,
      getEnableGoogleGemini: true,
      getGoogleGeminiApiKey: 'g',
    });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ provider: 'on-device' });

    setSettings({
      getEnableLocalLlm: true,
      getLocalLlmBaseUrl: ' http://x ',
      getEnableGoogleGemini: true,
      getGoogleGeminiApiKey: 'g',
    });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'local',
      baseUrl: 'http://x',
      apiKey: 'ollama',
      model: 'llama3',
    });

    setSettings({
      getEnableGoogleGemini: true,
      getGoogleGeminiApiKey: ' g ',
      getEnableOpenAi: true,
      getOpenAiApiKey: 'o',
    });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'gemini',
      apiKey: 'g',
    });

    setSettings({ getEnableOpenAi: true, getOpenAiApiKey: 'o' });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'openai',
      apiKey: 'o',
      model: DEFAULT_OPENAI_MODEL,
    });
  });

  it('sends the local server its custom headers', async () => {
    setSettings({
      getEnableLocalLlm: true,
      getLocalLlmBaseUrl: 'http://x',
      getLocalLlmHeaders: '[{"name":"X-Team","value":"gym"}]',
    });

    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      headers: [{ name: 'X-Team', value: 'gym' }],
    });
  });

  it('builds only the winning provider, so a provider that loses never saves its model', async () => {
    setSettings({
      getUseMusclogFreeTier: true,
      getEnableGoogleGemini: true,
      getGoogleGeminiApiKey: 'g',
      getGoogleGeminiModel: 'gemini-3-pro-preview',
    });
    mockSettings.setGoogleGeminiModel = jest.fn().mockResolvedValue(undefined);

    await expect(AiService.getAiConfig()).resolves.toMatchObject({ provider: 'gateway' });
    expect(mockSettings.setGoogleGeminiModel).not.toHaveBeenCalled();
  });

  it('is null when nothing is enabled with a key', async () => {
    setSettings({ getEnableGoogleGemini: true, getGoogleGeminiApiKey: '   ' });
    await expect(AiService.getAiConfig()).resolves.toBeNull();
  });

  it('reads the settings in parallel: none waits for another to finish', async () => {
    const order: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    setSettings({});
    mockSettings.getUseMusclogFreeTier = jest.fn(async () => {
      order.push('start-gateway');
      await gate;
      order.push('end-gateway');
      return false;
    });
    mockSettings.getLanguage = jest.fn(async () => {
      order.push('start-language');
      return 'en-US';
    });

    const pending = AiService.getAiConfig();
    await Promise.resolve();
    expect(order).toEqual(['start-gateway', 'start-language']);
    release();
    await pending;
  });

  it('returns null instead of throwing when a read fails', async () => {
    setSettings({});
    mockSettings.getUseOnDeviceAi = jest.fn().mockRejectedValue(new Error('db down'));
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(AiService.getAiConfig()).resolves.toBeNull();
  });
});

describe('AiService.getAiConfigForProvider', () => {
  it('answers for the named provider even when another one wins the priority order', async () => {
    setSettings({
      getUseMusclogFreeTier: true,
      getEnableGoogleGemini: true,
      getGoogleGeminiApiKey: ' g ',
    });

    await expect(AiService.getAiConfig()).resolves.toMatchObject({ provider: 'gateway' });
    await expect(AiService.getAiConfigForProvider('gemini')).resolves.toMatchObject({
      provider: 'gemini',
      apiKey: 'g',
      model: DEFAULT_GEMINI_MODEL,
    });
    await expect(AiService.getAiConfigForProvider('gateway')).resolves.toMatchObject({
      provider: 'gateway',
    });
  });

  it('builds each provider’s config the way getAiConfig does', async () => {
    setSettings({
      getEnableLocalLlm: true,
      getLocalLlmBaseUrl: ' http://x ',
      getEnableOpenAi: true,
      getOpenAiApiKey: 'o',
      getUseOnDeviceAi: true,
    });

    await expect(AiService.getAiConfigForProvider('local')).resolves.toMatchObject({
      provider: 'local',
      baseUrl: 'http://x',
      apiKey: 'ollama',
      model: 'llama3',
    });
    await expect(AiService.getAiConfigForProvider('openai')).resolves.toMatchObject({
      provider: 'openai',
      apiKey: 'o',
      model: DEFAULT_OPENAI_MODEL,
    });
    await expect(AiService.getAiConfigForProvider('on-device')).resolves.toEqual({
      provider: 'on-device',
      model: 'on-device',
      language: 'en-US',
      engine: 'apple',
      vision: false,
    });
  });

  it('is null when that provider is off, has no key, or is unavailable', async () => {
    setSettings({ getEnableGoogleGemini: false, getGoogleGeminiApiKey: 'g' });
    await expect(AiService.getAiConfigForProvider('gemini')).resolves.toBeNull();

    setSettings({ getEnableOpenAi: true, getOpenAiApiKey: '  ' });
    await expect(AiService.getAiConfigForProvider('openai')).resolves.toBeNull();

    setSettings({ getEnableLocalLlm: true, getLocalLlmBaseUrl: '   ' });
    await expect(AiService.getAiConfigForProvider('local')).resolves.toBeNull();

    setSettings({});
    await expect(AiService.getAiConfigForProvider('gateway')).resolves.toBeNull();
    await expect(AiService.getAiConfigForProvider('on-device')).resolves.toBeNull();

    setSettings({ getUseOnDeviceAi: true });
    await expect(AiService.getAiConfigForProvider('on-device')).resolves.toMatchObject({
      provider: 'on-device',
      engine: 'apple',
      vision: false,
    });
  });

  it('returns null instead of throwing when a read fails', async () => {
    setSettings({});
    mockSettings.getLanguage = jest.fn().mockRejectedValue(new Error('db down'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(AiService.getAiConfigForProvider('openai')).resolves.toBeNull();
  });
});

describe('AiService Claude', () => {
  it('is used when enabled with a key, after OpenAI in the priority order', async () => {
    setSettings({ getClaudeApiKey: ' c ' }, { [ENABLE_CLAUDE_SETTING_TYPE]: true });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'claude',
      apiKey: 'c',
      model: DEFAULT_CLAUDE_MODEL,
    });

    setSettings(
      { getClaudeApiKey: 'c', getEnableOpenAi: true, getOpenAiApiKey: 'o' },
      { [ENABLE_CLAUDE_SETTING_TYPE]: true }
    );
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ provider: 'openai' });
  });

  it('is not used when switched off or without a key', async () => {
    setSettings({ getClaudeApiKey: 'c' });
    await expect(AiService.getAiConfig()).resolves.toBeNull();

    setSettings({ getClaudeApiKey: '  ' }, { [ENABLE_CLAUDE_SETTING_TYPE]: true });
    await expect(AiService.getAiConfig()).resolves.toBeNull();
  });

  it('answers for Claude by name even while another provider would win', async () => {
    setSettings(
      { getClaudeApiKey: 'c', getUseOnDeviceAi: true },
      { [ENABLE_CLAUDE_SETTING_TYPE]: true }
    );
    await expect(AiService.getAiConfigForProvider('claude')).resolves.toMatchObject({
      provider: 'claude',
    });
  });

  it('uses the default for an unsupported stored model without saving it, and keeps a supported one', async () => {
    setSettings(
      { getClaudeApiKey: 'c' },
      { [ENABLE_CLAUDE_SETTING_TYPE]: true, [CLAUDE_MODEL_SETTING_TYPE]: 'claude-3-opus' }
    );
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ model: DEFAULT_CLAUDE_MODEL });
    expect(mockSettings.set).not.toHaveBeenCalled();

    setSettings(
      { getClaudeApiKey: 'c' },
      {
        [ENABLE_CLAUDE_SETTING_TYPE]: true,
        [CLAUDE_MODEL_SETTING_TYPE]: CLAUDE_MODELS.CLAUDE_HAIKU_5_5.value,
      }
    );
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ model: 'claude-haiku-5-5' });
    expect(mockSettings.set).not.toHaveBeenCalled();
  });
});
