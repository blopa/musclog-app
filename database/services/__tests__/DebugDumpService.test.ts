import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import { DebugDumpService } from '@/database/services/DebugDumpService';
import SettingsService from '@/database/services/SettingsService';

jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn(async (callback: () => Promise<void>) => callback()),
  },
}));

jest.mock('@/database/services/SettingsService', () => ({
  __esModule: true,
  default: {
    getDumpLlmRequests: jest.fn(),
    get: jest.fn(),
  },
}));

describe('DebugDumpService.logJsonEvent', () => {
  const createdRecords: Array<{
    provider: string;
    direction: string;
    operation: string;
    payloadJson: string;
  }> = [];

  beforeEach(() => {
    jest.clearAllMocks();
    createdRecords.length = 0;

    (database.get as jest.Mock).mockReturnValue({
      create: jest.fn(async (builder: (record: Record<string, unknown>) => void) => {
        const record: Record<string, unknown> = {};
        builder(record);
        createdRecords.push(
          record as {
            provider: string;
            direction: string;
            operation: string;
            payloadJson: string;
          }
        );
      }),
    });
  });

  it('redacts localLlmHeaders secret values even when params.secrets is omitted', async () => {
    jest.mocked(SettingsService.getDumpLlmRequests).mockResolvedValue(true);
    jest.mocked(SettingsService.get).mockImplementation(async (setting) => {
      if (setting.type === SETTINGS.localLlmHeaders.type) {
        return '[{"name":"CF-Access-Client-Secret","value":"cf-super-secret-value"},{"name":"X-Org","value":"org-secret-99"}]';
      }

      if (setting.type === SETTINGS.googleGeminiApiKey.type) {
        return 'gemini-secret-key';
      }

      return '';
    });

    await DebugDumpService.logJsonEvent({
      provider: 'local',
      direction: 'request',
      operation: 'chat',
      payload: {
        url: 'https://llm.example.com/v1/chat/completions?token=gemini-secret-key',
        headers: {
          'CF-Access-Client-Secret': 'cf-super-secret-value',
          'X-Org': 'org-secret-99',
        },
        body: { note: 'leaked cf-super-secret-value in body' },
      },
    });

    expect(createdRecords).toHaveLength(1);
    const stored = JSON.parse(createdRecords[0].payloadJson);
    expect(stored.headers['CF-Access-Client-Secret']).toBe('REDACTED');
    expect(stored.headers['X-Org']).toBe('REDACTED');
    expect(stored.body.note).toBe('leaked REDACTED in body');
    expect(stored.url).toBe('https://llm.example.com/v1/chat/completions?token=REDACTED');
  });

  it('does not write a record when LLM request dumping is disabled', async () => {
    jest.mocked(SettingsService.getDumpLlmRequests).mockResolvedValue(false);

    await DebugDumpService.logJsonEvent({
      provider: 'local',
      direction: 'request',
      operation: 'chat',
      payload: { test: true },
    });

    expect(database.write).not.toHaveBeenCalled();
    expect(createdRecords).toHaveLength(0);
  });
});
