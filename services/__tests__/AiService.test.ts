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
import { SETTINGS } from '@/constants/settingDefinitions';
import { applyDownloadedAiModelList, BUNDLED_AI_MODEL_LIST } from '@/utils/aiModelList';
import { getPromptLanguage, setPromptLanguage } from '@/utils/promptLanguage';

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

type SettingOverrides = Partial<Record<keyof typeof SETTINGS, unknown>> & {
  useOnDeviceAi?: boolean;
};

function setSettings(
  { useOnDeviceAi = false, ...values }: SettingOverrides,
  definitions: Record<string, unknown> = {}
) {
  const stored: Record<string, unknown> = { [ENABLE_CLAUDE_SETTING_TYPE]: false };
  const defaults: SettingOverrides = {
    language: 'en-US',
    useMusclogFreeTier: false,
    enableLocalLlm: false,
    localLlmBaseUrl: '',
    localLlmApiKey: '',
    localLlmHeaders: '',
    localLlmModel: '',
    enableGoogleGemini: false,
    googleGeminiApiKey: '',
    googleGeminiModel: '',
    enableOpenAi: false,
    openAiApiKey: '',
    openAiModel: '',
    claudeApiKey: '',
  };
  for (const [key, value] of Object.entries({ ...defaults, ...values })) {
    stored[SETTINGS[key as keyof typeof SETTINGS].type] = value;
  }
  stored[SETTINGS.useOnDeviceAi.type] = useOnDeviceAi;
  Object.assign(stored, definitions);
  mockSettings.get = jest.fn(async (definition: { type: string; defaultValue: unknown }) =>
    definition.type in stored ? stored[definition.type] : definition.defaultValue
  );
  mockSettings.set = jest.fn().mockResolvedValue(undefined);
}

describe('AiService prompt language', () => {
  afterEach(() => setPromptLanguage('en-US'));

  it.each([
    ['getAiConfig', () => AiService.getAiConfig()],
    ['getAiConfigForProvider', () => AiService.getAiConfigForProvider('gemini')],
  ])('%s sets the stored prompt language and keeps the app language', async (_name, load) => {
    setSettings({ enableGoogleGemini: true, googleGeminiApiKey: 'g', promptLanguage: 'es-ES' });

    await expect(load()).resolves.toMatchObject({ provider: 'gemini', language: 'en-US' });
    expect(getPromptLanguage()).toBe('es-ES');
  });
});

describe('AiService.getAiConfig stored models', () => {
  afterEach(() => {
    applyDownloadedAiModelList(null);
  });

  it('uses the default for an unsupported stored Gemini model and does not save it', async () => {
    setSettings(
      {
        enableGoogleGemini: true,
        googleGeminiApiKey: 'g',
      },
      { [GOOGLE_GEMINI_MODEL_SETTING_TYPE]: 'gemini-3-pro-preview' }
    );

    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'gemini',
      model: DEFAULT_GEMINI_MODEL,
    });
    expect(mockSettings.set).not.toHaveBeenCalledWith(
      SETTINGS.googleGeminiModel,
      expect.anything()
    );
    expect(mockSettings.set).not.toHaveBeenCalled();
  });

  it('uses the default for an unsupported stored OpenAI model and does not save it', async () => {
    setSettings(
      {
        enableOpenAi: true,
        openAiApiKey: 'o',
      },
      { [OPENAI_MODEL_SETTING_TYPE]: 'gpt-4o' }
    );

    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'openai',
      model: DEFAULT_OPENAI_MODEL,
    });
    expect(mockSettings.set).not.toHaveBeenCalledWith(SETTINGS.openAiModel, expect.anything());
    expect(mockSettings.set).not.toHaveBeenCalled();
  });

  it('keeps and does not rewrite a supported stored model', async () => {
    setSettings(
      {
        enableOpenAi: true,
        openAiApiKey: 'o',
      },
      { [OPENAI_MODEL_SETTING_TYPE]: OPENAI_MODELS.GPT_6_3_ASTRA.value }
    );
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ model: 'gpt-6.3-astra' });
    expect(mockSettings.set).not.toHaveBeenCalledWith(SETTINGS.openAiModel, expect.anything());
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
        enableOpenAi: true,
        openAiApiKey: 'o',
      },
      { [OPENAI_MODEL_SETTING_TYPE]: 'gpt-7-x' }
    );

    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'openai',
      model: 'gpt-7-x',
    });
    expect(mockSettings.set).not.toHaveBeenCalledWith(SETTINGS.openAiModel, expect.anything());
  });
});

describe('AiService.hasConfiguredProvider', () => {
  it('is false when nothing is set up', async () => {
    setSettings({});

    await expect(AiService.hasConfiguredProvider()).resolves.toBe(false);
  });

  it.each<[string, SettingOverrides]>([
    ['the free tier', { useMusclogFreeTier: true }],
    ['on-device AI', { useOnDeviceAi: true }],
    ['a local server', { enableLocalLlm: true, localLlmBaseUrl: 'http://x' }],
    ['an own key', { enableGoogleGemini: true, googleGeminiApiKey: 'g' }],
  ])('is true with %s', async (_name, settings) => {
    setSettings(settings);

    await expect(AiService.hasConfiguredProvider()).resolves.toBe(true);
  });

  it('counts a key only while its provider is switched on', async () => {
    setSettings({ googleGeminiApiKey: 'g' });

    await expect(AiService.hasConfiguredProvider()).resolves.toBe(false);
  });
});

describe('AiService.getAiConfig', () => {
  it('prefers the gateway over every other provider', async () => {
    setSettings({
      useMusclogFreeTier: true,
      enableGoogleGemini: true,
      googleGeminiApiKey: 'g',
    });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ provider: 'gateway' });
  });

  it('then on-device, then local, then Gemini, then OpenAI', async () => {
    setSettings({
      useOnDeviceAi: true,
      enableGoogleGemini: true,
      googleGeminiApiKey: 'g',
    });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ provider: 'on-device' });

    setSettings({
      enableLocalLlm: true,
      localLlmBaseUrl: ' http://x ',
      enableGoogleGemini: true,
      googleGeminiApiKey: 'g',
    });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'local',
      baseUrl: 'http://x',
      apiKey: 'ollama',
      model: 'llama3',
    });

    setSettings({
      enableGoogleGemini: true,
      googleGeminiApiKey: ' g ',
      enableOpenAi: true,
      openAiApiKey: 'o',
    });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'gemini',
      apiKey: 'g',
    });

    setSettings({ enableOpenAi: true, openAiApiKey: 'o' });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'openai',
      apiKey: 'o',
      model: DEFAULT_OPENAI_MODEL,
    });
  });

  it('sends the local server its custom headers', async () => {
    setSettings({
      enableLocalLlm: true,
      localLlmBaseUrl: 'http://x',
      localLlmHeaders: '[{"name":"X-Team","value":"gym"}]',
    });

    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      headers: [{ name: 'X-Team', value: 'gym' }],
    });
  });

  it('builds only the winning provider, so a provider that loses never saves its model', async () => {
    setSettings({
      useMusclogFreeTier: true,
      enableGoogleGemini: true,
      googleGeminiApiKey: 'g',
      googleGeminiModel: 'gemini-3-pro-preview',
    });

    await expect(AiService.getAiConfig()).resolves.toMatchObject({ provider: 'gateway' });
    expect(mockSettings.set).not.toHaveBeenCalledWith(
      SETTINGS.googleGeminiModel,
      expect.anything()
    );
  });

  it('is null when nothing is enabled with a key', async () => {
    setSettings({ enableGoogleGemini: true, googleGeminiApiKey: '   ' });
    await expect(AiService.getAiConfig()).resolves.toBeNull();
  });

  it('reads the settings in parallel: none waits for another to finish', async () => {
    const order: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    setSettings({});
    const readSetting = mockSettings.get;
    mockSettings.get = jest.fn(async (definition: { type: string; defaultValue: unknown }) => {
      if (definition === SETTINGS.useMusclogFreeTier) {
        order.push('start-gateway');
        await gate;
        order.push('end-gateway');
        return false;
      }
      if (definition === SETTINGS.language) {
        order.push('start-language');
        return 'en-US';
      }
      return readSetting(definition);
    });

    const pending = AiService.getAiConfig();
    await Promise.resolve();
    expect(order).toEqual(['start-gateway', 'start-language']);
    release();
    await pending;
  });

  it('returns null instead of throwing when a read fails', async () => {
    setSettings({});
    const readSetting = mockSettings.get;
    mockSettings.get = jest.fn((definition: { type: string; defaultValue: unknown }) =>
      definition.type === SETTINGS.useOnDeviceAi.type
        ? Promise.reject(new Error('db down'))
        : readSetting(definition)
    );
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(AiService.getAiConfig()).resolves.toBeNull();
  });
});

describe('AiService.getAiConfigForProvider', () => {
  it('answers for the named provider even when another one wins the priority order', async () => {
    setSettings({
      useMusclogFreeTier: true,
      enableGoogleGemini: true,
      googleGeminiApiKey: ' g ',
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
      enableLocalLlm: true,
      localLlmBaseUrl: ' http://x ',
      enableOpenAi: true,
      openAiApiKey: 'o',
      useOnDeviceAi: true,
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
    setSettings({ enableGoogleGemini: false, googleGeminiApiKey: 'g' });
    await expect(AiService.getAiConfigForProvider('gemini')).resolves.toBeNull();

    setSettings({ enableOpenAi: true, openAiApiKey: '  ' });
    await expect(AiService.getAiConfigForProvider('openai')).resolves.toBeNull();

    setSettings({ enableLocalLlm: true, localLlmBaseUrl: '   ' });
    await expect(AiService.getAiConfigForProvider('local')).resolves.toBeNull();

    setSettings({});
    await expect(AiService.getAiConfigForProvider('gateway')).resolves.toBeNull();
    await expect(AiService.getAiConfigForProvider('on-device')).resolves.toBeNull();

    setSettings({ useOnDeviceAi: true });
    await expect(AiService.getAiConfigForProvider('on-device')).resolves.toMatchObject({
      provider: 'on-device',
      engine: 'apple',
      vision: false,
    });
  });

  it('returns null instead of throwing when a read fails', async () => {
    setSettings({});
    const readSetting = mockSettings.get;
    mockSettings.get = jest.fn(async (definition: { type: string; defaultValue: unknown }) => {
      if (definition === SETTINGS.language) {
        throw new Error('db down');
      }
      return readSetting(definition);
    });
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(AiService.getAiConfigForProvider('openai')).resolves.toBeNull();
  });
});

describe('AiService Claude', () => {
  it('is used when enabled with a key, after OpenAI in the priority order', async () => {
    setSettings({ claudeApiKey: ' c ' }, { [ENABLE_CLAUDE_SETTING_TYPE]: true });
    await expect(AiService.getAiConfig()).resolves.toMatchObject({
      provider: 'claude',
      apiKey: 'c',
      model: DEFAULT_CLAUDE_MODEL,
    });

    setSettings(
      { claudeApiKey: 'c', enableOpenAi: true, openAiApiKey: 'o' },
      { [ENABLE_CLAUDE_SETTING_TYPE]: true }
    );
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ provider: 'openai' });
  });

  it('is not used when switched off or without a key', async () => {
    setSettings({ claudeApiKey: 'c' });
    await expect(AiService.getAiConfig()).resolves.toBeNull();

    setSettings({ claudeApiKey: '  ' }, { [ENABLE_CLAUDE_SETTING_TYPE]: true });
    await expect(AiService.getAiConfig()).resolves.toBeNull();
  });

  it('answers for Claude by name even while another provider would win', async () => {
    setSettings({ claudeApiKey: 'c', useOnDeviceAi: true }, { [ENABLE_CLAUDE_SETTING_TYPE]: true });
    await expect(AiService.getAiConfigForProvider('claude')).resolves.toMatchObject({
      provider: 'claude',
    });
  });

  it('uses the default for an unsupported stored model without saving it, and keeps a supported one', async () => {
    setSettings(
      { claudeApiKey: 'c' },
      { [ENABLE_CLAUDE_SETTING_TYPE]: true, [CLAUDE_MODEL_SETTING_TYPE]: 'claude-3-opus' }
    );
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ model: DEFAULT_CLAUDE_MODEL });
    expect(mockSettings.set).not.toHaveBeenCalled();

    setSettings(
      { claudeApiKey: 'c' },
      {
        [ENABLE_CLAUDE_SETTING_TYPE]: true,
        [CLAUDE_MODEL_SETTING_TYPE]: CLAUDE_MODELS.CLAUDE_HAIKU_5_5.value,
      }
    );
    await expect(AiService.getAiConfig()).resolves.toMatchObject({ model: 'claude-haiku-5-5' });
    expect(mockSettings.set).not.toHaveBeenCalled();
  });
});
