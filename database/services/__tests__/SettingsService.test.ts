import { of } from 'rxjs';

import { DEFAULT_HOME_ACTIONS, MAX_HOME_ACTIONS } from '@/constants/homeActions';
import { settingEntry, SETTINGS } from '@/constants/settingDefinitions';
import {
  COACH_CUSTOM_PERSONA_SETTING_TYPE,
  CONVERSATION_CONTEXT,
  COMEBACK_STATE_SETTING_TYPE,
  ENABLE_FASTED_DAY_SETTING_TYPE,
  HOME_ACTIONS_SETTING_TYPE,
  LOCAL_LLM_BASE_URL_SETTING_TYPE,
  LOCAL_LLM_HEADERS_SETTING_TYPE,
  LOCAL_LLM_MODEL_SETTING_TYPE,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
  ON_DEVICE_ENGINE_SETTING_TYPE,
  OPENAI_API_KEY_SETTING_TYPE,
  REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE,
  SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE,
  THEME_SETTING_TYPE,
  UNITS_SETTING_TYPE,
  USE_ON_DEVICE_AI_SETTING_TYPE,
} from '@/constants/settings';
import { waitForBootMigrations } from '@/database/dbReady';
import { database } from '@/database/database-instance';
import { setAppearance, setInitialAppearance } from '@/database/services/appearanceSettings';
import { SettingsService } from '@/database/services/SettingsService';
import { flushWebDatabase } from '@/database/flushWebDatabase';
import { syncCrashReporting } from '@/utils/crashReporting';
import { decryptDatabaseValue } from '@/utils/encryption';
import { FOCUS_PRESETS } from '@/utils/trackingFocusPreset';

jest.mock('@/database/flushWebDatabase', () => ({
  flushWebDatabase: jest.fn(async () => undefined),
}));

jest.mock('@/utils/crashReporting', () => ({
  syncCrashReporting: jest.fn(async () => undefined),
}));

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: unknown) => ({ field, condition })),
    eq: jest.fn((value: unknown) => value),
  },
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn(async (callback: () => Promise<void>) => callback()),
    batch: jest.fn(async () => undefined),
  },
}));

jest.mock('@/database/encryptionHelpers', () => ({
  encryptOptionalString: jest.fn(async (value: string | null | undefined) =>
    value && String(value).trim() ? `enc(${String(value).trim()})` : ''
  ),
}));

jest.mock('@/utils/encryption', () => ({
  decryptDatabaseValue: jest.fn(async (cipher: string | undefined) => {
    const match = /^enc\((.*)\)$/.exec(cipher ?? '');
    return match ? match[1] : '';
  }),
}));

jest.mock('@/utils/units', () => ({ getDefaultUnits: jest.fn(() => 'metric') }));

jest.mock('@/database/dbReady', () => ({
  ...jest.requireActual('@/database/dbReady'),
  waitForBootMigrations: jest.fn(async () => undefined),
}));

const deferred = <T = void>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

type SettingRow = {
  id: string;
  type: string;
  value: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
  update: (callback: (row: SettingRow) => void) => Promise<void>;
  prepareUpdate: (callback: (row: SettingRow) => void) => SettingRow;
};

const mockDatabase = database as jest.Mocked<typeof database>;

function installSettingsTable(seed: Partial<SettingRow>[] = []) {
  const rows: SettingRow[] = [];
  const preparedCreates: SettingRow[] = [];
  let nextId = 1;

  const makeRow = (fields: Partial<SettingRow>): SettingRow => {
    const row: SettingRow = {
      id: fields.id ?? `setting-${nextId++}`,
      type: fields.type ?? '',
      value: fields.value ?? '',
      createdAt: fields.createdAt ?? 0,
      updatedAt: fields.updatedAt ?? 0,
      deletedAt: fields.deletedAt ?? null,
      update: async (callback) => {
        callback(row);
      },
      prepareUpdate: (callback) => {
        callback(row);
        return row;
      },
    };
    return row;
  };

  for (const fields of seed) {
    rows.push(makeRow(fields));
  }

  const collection = {
    query: (...clauses: { field: string; condition: unknown }[]) => ({
      fetch: async () => {
        const typeClause = clauses.find((clause) => clause.field === 'type');
        return rows.filter(
          (row) => row.deletedAt == null && (!typeClause || row.type === typeClause.condition)
        );
      },
      fetchCount: async () => {
        const typeClause = clauses.find((clause) => clause.field === 'type');
        return rows.filter(
          (row) => row.deletedAt == null && (!typeClause || row.type === typeClause.condition)
        ).length;
      },
    }),
    create: async (callback: (row: SettingRow) => void) => {
      const row = makeRow({});
      callback(row);
      rows.push(row);
      return row;
    },
    prepareCreate: (callback: (row: SettingRow) => void) => {
      const row = makeRow({});
      callback(row);
      preparedCreates.push(row);
      return row;
    },
  };

  mockDatabase.batch.mockImplementation(async (...records: SettingRow[]) => {
    for (const record of preparedCreates) {
      if (records.includes(record) && !rows.includes(record)) {
        rows.push(record);
      }
    }
  });

  mockDatabase.get.mockReturnValue(collection as any);
  return rows;
}

const valuesFor = (rows: SettingRow[], type: string) =>
  rows.filter((row) => row.type === type && row.deletedAt == null).map((row) => row.value);

describe('SettingsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (mockDatabase.write as jest.Mock).mockImplementation(async (callback: () => Promise<void>) =>
      callback()
    );
  });

  describe('anonymous bug report', () => {
    it('turning it off stops crash reporting at once', async () => {
      installSettingsTable();

      await SettingsService.setAnonymousBugReport(false);

      expect(syncCrashReporting).toHaveBeenCalledTimes(1);
      expect(syncCrashReporting).toHaveBeenCalledWith(false);
    });

    it('persists the choice to the browser database before it resolves', async () => {
      installSettingsTable();
      const order: string[] = [];
      jest.mocked(syncCrashReporting).mockImplementationOnce(async () => {
        order.push('sync');
      });
      jest.mocked(flushWebDatabase).mockImplementationOnce(async () => {
        order.push('flush');
      });

      await SettingsService.setAnonymousBugReport(false);

      expect(order).toEqual(['sync', 'flush']);
    });

    it('turning it on starts crash reporting at once', async () => {
      installSettingsTable();

      await SettingsService.setAnonymousBugReport(true);

      expect(syncCrashReporting).toHaveBeenCalledWith(true);
    });

    it('applies the stored value on every read, defaulting to on', async () => {
      installSettingsTable();

      expect(await SettingsService.getAnonymousBugReport()).toBe(true);
      expect(syncCrashReporting).toHaveBeenCalledWith(true);
    });

    it('applies an off value read back from the database', async () => {
      installSettingsTable();
      await SettingsService.setAnonymousBugReport(false);
      jest.mocked(syncCrashReporting).mockClear();

      expect(await SettingsService.getAnonymousBugReport()).toBe(false);
      expect(syncCrashReporting).toHaveBeenCalledWith(false);
    });
  });

  describe('initial theme', () => {
    const defaults = { preference: 'kinetic-scope', plated: true, background: true } as const;

    it('stores only the referrer theme and leaves style preferences alone', async () => {
      const rows = installSettingsTable([{ type: SETTINGS.themePlated.type, value: 'false' }]);

      await setInitialAppearance('kinetic-retro');

      expect(valuesFor(rows, THEME_SETTING_TYPE)).toEqual(['kinetic-retro']);
      expect(valuesFor(rows, SETTINGS.themePlated.type)).toEqual(['false']);
      expect(valuesFor(rows, SETTINGS.themeBackground.type)).toEqual([]);
    });

    it('never overrides a stored theme', async () => {
      const rows = installSettingsTable([{ type: THEME_SETTING_TYPE, value: 'kinetic-light' }]);

      await setInitialAppearance('kinetic-retro');

      expect(valuesFor(rows, THEME_SETTING_TYPE)).toEqual(['kinetic-light']);
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('treats an explicit System preference as an existing choice for all defaults', async () => {
      const rows = installSettingsTable([{ type: THEME_SETTING_TYPE, value: 'system' }]);

      await setInitialAppearance(defaults);

      expect(mockDatabase.batch).not.toHaveBeenCalled();
      expect(valuesFor(rows, THEME_SETTING_TYPE)).toEqual(['system']);
      expect(valuesFor(rows, SETTINGS.themePlated.type)).toEqual([]);
      expect(valuesFor(rows, SETTINGS.themeBackground.type)).toEqual([]);
    });

    it('does not leave a partial appearance when the initial batch fails and can retry', async () => {
      const rows = installSettingsTable();
      mockDatabase.batch.mockRejectedValueOnce(new Error('database closed'));

      await expect(setInitialAppearance(defaults)).rejects.toThrow('database closed');

      expect(valuesFor(rows, THEME_SETTING_TYPE)).toEqual([]);
      expect(valuesFor(rows, SETTINGS.themePlated.type)).toEqual([]);
      expect(valuesFor(rows, SETTINGS.themeBackground.type)).toEqual([]);

      await setInitialAppearance(defaults);

      expect(mockDatabase.write).toHaveBeenCalledTimes(2);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(2);
      expect(valuesFor(rows, THEME_SETTING_TYPE)).toEqual(['kinetic-scope']);
      expect(valuesFor(rows, SETTINGS.themePlated.type)).toEqual(['true']);
      expect(valuesFor(rows, SETTINGS.themeBackground.type)).toEqual(['true']);
    });
  });

  describe('units', () => {
    it('stores metric/imperial as the "0"/"1" flag the schema expects and reads it back', async () => {
      const rows = installSettingsTable();

      await SettingsService.set(SETTINGS.units, 'imperial');
      expect(valuesFor(rows, UNITS_SETTING_TYPE)).toEqual(['1']);
      expect(await SettingsService.get(SETTINGS.units)).toBe('imperial');

      await SettingsService.set(SETTINGS.units, 'metric');
      expect(valuesFor(rows, UNITS_SETTING_TYPE)).toEqual(['0']);
      expect(await SettingsService.get(SETTINGS.units)).toBe('metric');
    });

    it('upserts rather than appending a second row on every change', async () => {
      const rows = installSettingsTable();

      await SettingsService.set(SETTINGS.units, 'imperial');
      await SettingsService.set(SETTINGS.units, 'metric');

      expect(rows.filter((row) => row.type === UNITS_SETTING_TYPE)).toHaveLength(1);
    });

    it('falls back to the device-derived default when the user never chose', async () => {
      installSettingsTable();

      expect(await SettingsService.get(SETTINGS.units)).toBe('metric');
    });

    it('queries inside database.write so concurrent units writes do not create duplicate rows', async () => {
      const rows = installSettingsTable();
      let queue = Promise.resolve();
      (mockDatabase.write as jest.Mock).mockImplementation((callback: () => Promise<void>) => {
        const next = queue.then(() => callback());
        queue = next.catch(() => undefined);
        return next;
      });

      await Promise.all([
        SettingsService.set(SETTINGS.units, 'imperial'),
        SettingsService.set(SETTINGS.units, 'metric'),
      ]);

      expect(rows.filter((row) => row.type === UNITS_SETTING_TYPE)).toHaveLength(1);
      expect(valuesFor(rows, UNITS_SETTING_TYPE)).toEqual(['0']);
    });
  });

  describe('typed accessors', () => {
    it('defaults the fasting-day feature to off', async () => {
      installSettingsTable();

      expect(await SettingsService.get(SETTINGS.enableFastedDay)).toBe(false);
    });

    it('round-trips a boolean through the string column', async () => {
      const rows = installSettingsTable();

      await SettingsService.set(SETTINGS.enableFastedDay, true);

      expect(valuesFor(rows, ENABLE_FASTED_DAY_SETTING_TYPE)).toEqual(['true']);
      expect(await SettingsService.get(SETTINGS.enableFastedDay)).toBe(true);

      await SettingsService.set(SETTINGS.enableFastedDay, false);
      expect(await SettingsService.get(SETTINGS.enableFastedDay)).toBe(false);
    });

    it('keeps opt-out defaults true when unset (foundation foods)', async () => {
      installSettingsTable();

      expect(await SettingsService.get(SETTINGS.sendFoundationFoodsToLlm)).toBe(true);
    });

    it('reads the most recently updated row when duplicates exist', async () => {
      installSettingsTable([
        { type: ENABLE_FASTED_DAY_SETTING_TYPE, value: 'false', updatedAt: 100 },
        { type: ENABLE_FASTED_DAY_SETTING_TYPE, value: 'true', updatedAt: 200 },
      ]);

      expect(await SettingsService.get(SETTINGS.enableFastedDay)).toBe(true);
    });

    it('collapses duplicate rows on write, keeping the newest and soft-deleting the rest', async () => {
      const rows = installSettingsTable([
        { id: 'stale', type: ENABLE_FASTED_DAY_SETTING_TYPE, value: 'false', updatedAt: 100 },
        { id: 'newest', type: ENABLE_FASTED_DAY_SETTING_TYPE, value: 'false', updatedAt: 200 },
      ]);

      await SettingsService.set(SETTINGS.enableFastedDay, true);

      expect(rows.find((row) => row.id === 'stale')?.deletedAt).not.toBeNull();
      expect(valuesFor(rows, ENABLE_FASTED_DAY_SETTING_TYPE)).toEqual(['true']);
      expect(await SettingsService.get(SETTINGS.enableFastedDay)).toBe(true);
    });

    it('round-trips the theme preference and defaults to "system"', async () => {
      const rows = installSettingsTable();

      expect(await SettingsService.get(SETTINGS.theme)).toBe('system');

      await SettingsService.set(SETTINGS.theme, 'kinetic-volt');

      expect(valuesFor(rows, THEME_SETTING_TYPE)).toEqual(['kinetic-volt']);
      expect(await SettingsService.get(SETTINGS.theme)).toBe('kinetic-volt');
    });

    it.each([
      { plated: true, background: false, storedPlated: 'true', storedBackground: 'false' },
      { plated: false, background: true, storedPlated: 'false', storedBackground: 'true' },
      { plated: null, background: null, storedPlated: '', storedBackground: '' },
    ])(
      'commits the theme, plated=$plated and background=$background together',
      async ({ plated, background, storedPlated, storedBackground }) => {
        const rows = installSettingsTable([
          { type: THEME_SETTING_TYPE, value: 'system', updatedAt: 1 },
          { type: SETTINGS.themePlated.type, value: 'true', updatedAt: 1 },
        ]);

        await setAppearance({ preference: 'kinetic-retro', plated, background });

        expect(mockDatabase.write).toHaveBeenCalledTimes(1);
        expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
        expect(mockDatabase.batch).toHaveBeenCalledWith(
          expect.objectContaining({ type: THEME_SETTING_TYPE, value: 'kinetic-retro' }),
          expect.objectContaining({ type: SETTINGS.themePlated.type, value: storedPlated }),
          expect.objectContaining({ type: SETTINGS.themeBackground.type, value: storedBackground })
        );
        expect(valuesFor(rows, THEME_SETTING_TYPE)).toEqual(['kinetic-retro']);
        expect(valuesFor(rows, SETTINGS.themePlated.type)).toEqual([storedPlated]);
        expect(valuesFor(rows, SETTINGS.themeBackground.type)).toEqual([storedBackground]);
        expect(await SettingsService.get(SETTINGS.theme)).toBe('kinetic-retro');
        expect(await SettingsService.get(SETTINGS.themePlated)).toBe(plated);
        expect(await SettingsService.get(SETTINGS.themeBackground)).toBe(background);
      }
    );

    it('queries inside database.write so concurrent theme writes do not create duplicate rows', async () => {
      const rows = installSettingsTable();
      let queue = Promise.resolve();
      (mockDatabase.write as jest.Mock).mockImplementation((callback: () => Promise<void>) => {
        const next = queue.then(() => callback());
        queue = next.catch(() => undefined);
        return next;
      });

      await Promise.all([
        SettingsService.set(SETTINGS.theme, 'kinetic-volt'),
        SettingsService.set(SETTINGS.theme, 'kinetic-light'),
      ]);

      expect(rows.filter((row) => row.type === THEME_SETTING_TYPE)).toHaveLength(1);
      expect(valuesFor(rows, THEME_SETTING_TYPE)).toEqual(['kinetic-light']);
    });

    it('maps legacy dark and light preferences to their named Kinetic themes', async () => {
      installSettingsTable([{ type: THEME_SETTING_TYPE, value: 'dark', updatedAt: 1 }]);

      expect(await SettingsService.get(SETTINGS.theme)).toBe('kinetic-depth');

      installSettingsTable([{ type: THEME_SETTING_TYPE, value: 'light', updatedAt: 1 }]);

      expect(await SettingsService.get(SETTINGS.theme)).toBe('kinetic-light');
    });

    it('returns null for the last water prompt day when unset or unparseable', async () => {
      installSettingsTable([
        { type: 'last_home_water_prompt_answered_day', value: 'not-a-number', updatedAt: 1 },
      ]);

      expect(await SettingsService.getLastHomeWaterPromptAnsweredDay()).toBeNull();
    });

    it('round-trips the last water prompt day as a number', async () => {
      installSettingsTable();

      await SettingsService.setLastHomeWaterPromptAnsweredDay(1_700_000_000_000);

      expect(await SettingsService.getLastHomeWaterPromptAnsweredDay()).toBe(1_700_000_000_000);
    });
  });

  describe('nav slots', () => {
    it('defaults each slot to its own destination', async () => {
      installSettingsTable();

      expect(await SettingsService.get(SETTINGS.navSlot1)).toBe('workouts');
      expect(await SettingsService.get(SETTINGS.navSlot2)).toBe('food');
      expect(await SettingsService.get(SETTINGS.navSlot3)).toBe('coach');
    });

    it('reads an unknown stored slot as its focus default', async () => {
      installSettingsTable([
        { type: NAV_SLOT_1_SETTING_TYPE, value: 'not-a-destination', updatedAt: 1 },
      ]);

      expect(await SettingsService.get(SETTINGS.navSlot1)).toBe(FOCUS_PRESETS.both.navSlot1);
    });

    it('writes each slot to its own setting type', async () => {
      const rows = installSettingsTable();

      await SettingsService.set(SETTINGS.navSlot1, 'notes');
      await SettingsService.set(SETTINGS.navSlot3, 'progress');

      expect(valuesFor(rows, NAV_SLOT_1_SETTING_TYPE)).toEqual(['notes']);
      expect(valuesFor(rows, NAV_SLOT_3_SETTING_TYPE)).toEqual(['progress']);
      expect(await SettingsService.get(SETTINGS.navSlot2)).toBe('food');
    });

    it('swaps two slots inside a single write block', async () => {
      const rows = installSettingsTable([
        { type: NAV_SLOT_1_SETTING_TYPE, value: 'workouts', updatedAt: 1 },
        { type: NAV_SLOT_2_SETTING_TYPE, value: 'food', updatedAt: 1 },
      ]);

      await SettingsService.swapNavSlots(1, 'food', 2, 'workouts');

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(valuesFor(rows, NAV_SLOT_1_SETTING_TYPE)).toEqual(['food']);
      expect(valuesFor(rows, NAV_SLOT_2_SETTING_TYPE)).toEqual(['workouts']);
    });
  });

  describe('conversation context', () => {
    it('reads an unknown stored context as general', async () => {
      installSettingsTable([{ type: CONVERSATION_CONTEXT, value: 'not-a-context', updatedAt: 1 }]);

      expect(await SettingsService.get(SETTINGS.conversationContext)).toBe('general');
    });
  });

  describe('home actions', () => {
    it('stores the chosen actions as a JSON array in display order', async () => {
      const rows = installSettingsTable();

      await SettingsService.set(SETTINGS.homeActions, ['track_food', 'start_workout', 'add_note']);

      expect(valuesFor(rows, HOME_ACTIONS_SETTING_TYPE)).toEqual([
        '["track_food","start_workout","add_note"]',
      ]);
      expect(await SettingsService.get(SETTINGS.homeActions)).toEqual([
        'track_food',
        'start_workout',
        'add_note',
      ]);
    });

    it('clamps a longer selection to the home screen capacity', async () => {
      installSettingsTable();

      await SettingsService.set(SETTINGS.homeActions, [
        'start_workout',
        'track_food',
        'scan_barcode',
        'ai_photo',
        'my_meals',
      ]);

      expect(await SettingsService.get(SETTINGS.homeActions)).toHaveLength(MAX_HOME_ACTIONS);
    });

    it('returns a value the parser resolves to the default when unset', async () => {
      installSettingsTable();

      expect(await SettingsService.get(SETTINGS.homeActions)).toEqual([...DEFAULT_HOME_ACTIONS]);
    });
  });

  describe('coach quick settings', () => {
    it('persists every field in one write so a partial update is impossible', async () => {
      const rows = installSettingsTable();

      await SettingsService.setCoachQuickSettings({
        thinkingLevel: 'high',
        sendFoundationFoodsToLlm: false,
        nutritionLogHistoryDays: '30',
        workoutHistoryDays: '7',
        useOcrBeforeAi: true,
      });

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(rows).toHaveLength(5);
      expect(await SettingsService.get(SETTINGS.thinkingLevel)).toBe('high');
      expect(rows.find((row) => row.type === SETTINGS.thinkingLevel.type)?.value).toBe('high');
      expect(await SettingsService.get(SETTINGS.sendFoundationFoodsToLlm)).toBe(false);
      expect(await SettingsService.get(SETTINGS.nutritionLogHistoryDays)).toBe('30');
      expect(await SettingsService.get(SETTINGS.workoutHistoryDays)).toBe('7');
    });

    it('leaves the OCR setting untouched when the caller omits it', async () => {
      const rows = installSettingsTable();

      await SettingsService.setCoachQuickSettings({
        thinkingLevel: 'off',
        sendFoundationFoodsToLlm: true,
        nutritionLogHistoryDays: 'none',
        workoutHistoryDays: 'none',
      });

      expect(rows).toHaveLength(4);
      expect(rows.some((row) => row.type === 'use_ocr_before_ai')).toBe(false);
    });
  });

  describe('encrypted API keys', () => {
    it('never stores an API key in plaintext, and decrypts it on read', async () => {
      const rows = installSettingsTable();

      await SettingsService.set(SETTINGS.openAiApiKey, 'sk-secret');

      expect(valuesFor(rows, OPENAI_API_KEY_SETTING_TYPE)).toEqual(['enc(sk-secret)']);
      expect(await SettingsService.get(SETTINGS.openAiApiKey)).toBe('sk-secret');
    });

    it('falls back to the raw value for legacy plaintext rows written before encryption', async () => {
      installSettingsTable([
        { type: OPENAI_API_KEY_SETTING_TYPE, value: 'sk-legacy-plaintext', updatedAt: 1 },
      ]);

      expect(await SettingsService.get(SETTINGS.openAiApiKey)).toBe('sk-legacy-plaintext');
    });

    it('returns an empty string without attempting decryption when no key is stored', async () => {
      installSettingsTable();

      expect(await SettingsService.get(SETTINGS.openAiApiKey)).toBe('');
      expect(decryptDatabaseValue).not.toHaveBeenCalled();
    });

    it('round-trips encrypted SettingDefinition values via SettingsService.set and get', async () => {
      const rows = installSettingsTable();
      const headers = '[{"name":"CF-Access-Client-Secret","value":"top-secret"}]';

      await SettingsService.set(SETTINGS.localLlmHeaders, headers);

      expect(valuesFor(rows, LOCAL_LLM_HEADERS_SETTING_TYPE)).toEqual([`enc(${headers})`]);
      expect(await SettingsService.get(SETTINGS.localLlmHeaders)).toBe(headers);
    });

    it('writes encrypted and plain entries together in one atomic setSettings batch', async () => {
      const rows = installSettingsTable();
      const headers = '[{"name":"X-Auth","value":"hdr-secret"}]';

      await SettingsService.setSettings([
        settingEntry(SETTINGS.localLlmApiKey, 'local-secret'),
        settingEntry(SETTINGS.localLlmHeaders, headers),
        settingEntry(SETTINGS.localLlmModel, 'qwen3'),
        settingEntry(SETTINGS.localLlmBaseUrl, 'http://127.0.0.1:11434/v1'),
      ]);

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect(valuesFor(rows, SETTINGS.localLlmApiKey.type)).toEqual(['enc(local-secret)']);
      expect(valuesFor(rows, LOCAL_LLM_HEADERS_SETTING_TYPE)).toEqual([`enc(${headers})`]);
      expect(valuesFor(rows, LOCAL_LLM_MODEL_SETTING_TYPE)).toEqual(['qwen3']);
      expect(valuesFor(rows, LOCAL_LLM_BASE_URL_SETTING_TYPE)).toEqual([
        'http://127.0.0.1:11434/v1',
      ]);
      expect(await SettingsService.get(SETTINGS.localLlmApiKey)).toBe('local-secret');
      expect(await SettingsService.get(SETTINGS.localLlmHeaders)).toBe(headers);
    });
  });

  describe('migrateApiKeysToEncrypted', () => {
    it('re-saves legacy plaintext keys and localLlmHeaders as ciphertext', async () => {
      const headers = '[{"name":"X-Token","value":"plain-header-secret"}]';
      const rows = installSettingsTable([
        { type: OPENAI_API_KEY_SETTING_TYPE, value: 'sk-legacy', updatedAt: 1 },
        { type: LOCAL_LLM_HEADERS_SETTING_TYPE, value: headers, updatedAt: 1 },
      ]);

      await SettingsService.migrateApiKeysToEncrypted();

      expect(valuesFor(rows, OPENAI_API_KEY_SETTING_TYPE)).toEqual(['enc(sk-legacy)']);
      expect(valuesFor(rows, LOCAL_LLM_HEADERS_SETTING_TYPE)).toEqual([`enc(${headers})`]);
      expect(await SettingsService.get(SETTINGS.openAiApiKey)).toBe('sk-legacy');
      expect(await SettingsService.get(SETTINGS.localLlmHeaders)).toBe(headers);
    });

    it('leaves an already-encrypted key untouched', async () => {
      const rows = installSettingsTable([
        { type: OPENAI_API_KEY_SETTING_TYPE, value: 'enc(sk-live)', updatedAt: 1 },
      ]);

      await SettingsService.migrateApiKeysToEncrypted();
      await SettingsService.migrateApiKeysToEncrypted();

      expect(valuesFor(rows, OPENAI_API_KEY_SETTING_TYPE)).toEqual(['enc(sk-live)']);
      expect(mockDatabase.write).not.toHaveBeenCalled();
    });

    it('opens no write at all when no keys are configured', async () => {
      installSettingsTable();

      await SettingsService.migrateApiKeysToEncrypted();

      expect(mockDatabase.write).not.toHaveBeenCalled();
      expect(decryptDatabaseValue).not.toHaveBeenCalled();
    });
  });

  describe('migrateRequireExportEncryptionDefault', () => {
    it('turns the setting on for users who never configured it', async () => {
      const rows = installSettingsTable();

      await SettingsService.migrateRequireExportEncryptionDefault();

      expect(valuesFor(rows, REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE)).toEqual(['true']);
    });

    it('does not resurrect the default over an explicit opt-out', async () => {
      const rows = installSettingsTable([
        { type: REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE, value: 'false', updatedAt: 1 },
      ]);

      await SettingsService.migrateRequireExportEncryptionDefault();

      expect(valuesFor(rows, REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE)).toEqual(['false']);
      expect(mockDatabase.write).not.toHaveBeenCalled();
      expect(await SettingsService.get(SETTINGS.requireExportEncryption)).toBe(false);
    });
  });

  describe('setSettingValues deduplication', () => {
    it('collapses repeated types in one batch to the last value, writing a single row', async () => {
      const rows = installSettingsTable();

      await SettingsService.setCoachQuickSettings({
        thinkingLevel: 'medium',
        sendFoundationFoodsToLlm: true,
        nutritionLogHistoryDays: '7',
        workoutHistoryDays: '7',
      });

      expect(valuesFor(rows, SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE)).toEqual(['true']);
      expect(
        rows.filter((row) => row.type === SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE)
      ).toHaveLength(1);
    });
  });
  describe('comeback state', () => {
    it('reads the default state when nothing is stored', async () => {
      installSettingsTable();

      const state = await SettingsService.get(SETTINGS.comebackState);

      expect(state.status).toBe('none');
      expect(state.minimumDays).toEqual([]);
    });

    it('keeps both of two concurrent updates instead of the last read winning', async () => {
      const rows = installSettingsTable();

      await Promise.all([
        SettingsService.updateComebackState((current) => ({
          ...current,
          minimumDays: [...current.minimumDays, '2026-09-01'],
        })),
        SettingsService.updateComebackState((current) => ({
          ...current,
          minimumDays: [...current.minimumDays, '2026-09-02'],
        })),
      ]);

      const state = await SettingsService.get(SETTINGS.comebackState);
      expect(state.minimumDays).toEqual(['2026-09-01', '2026-09-02']);
      expect(valuesFor(rows, COMEBACK_STATE_SETTING_TYPE)).toHaveLength(1);
    });

    it('merges a plain patch and normalizes out-of-range values', async () => {
      installSettingsTable();

      const next = await SettingsService.updateComebackState({
        status: 'active',
        adaptive: { durationWeeks: 99, outcomes: [] },
      });

      expect(next.status).toBe('active');
      expect(next.adaptive.durationWeeks).toBeLessThanOrEqual(12);
    });

    it('keeps accepting updates after one of them throws', async () => {
      installSettingsTable();

      await expect(
        SettingsService.updateComebackState(() => {
          throw new Error('boom');
        })
      ).rejects.toThrow('boom');

      const next = await SettingsService.updateComebackState({ status: 'active' });
      expect(next.status).toBe('active');
    });
  });
  describe('custom coach persona', () => {
    it('keeps both of two concurrent edits instead of the last read winning', async () => {
      const rows = installSettingsTable();

      await Promise.all([
        SettingsService.updateCoachCustomPersona({ name: '  Coach Atlas ' }),
        SettingsService.updateCoachCustomPersona({ voice: 'Calm drill sergeant.' }),
      ]);

      const stored = await SettingsService.get(SETTINGS.coachCustomPersona);
      expect(stored).toEqual({ name: 'Coach Atlas', voice: 'Calm drill sergeant.', avatar: '' });
      expect(valuesFor(rows, COACH_CUSTOM_PERSONA_SETTING_TYPE)).toHaveLength(1);
    });

    it('drops an avatar that is not an image data URI', async () => {
      installSettingsTable();

      const next = await SettingsService.updateCoachCustomPersona({
        name: 'Atlas',
        avatar: 'https://evil.example/a.png',
      });

      expect(next.avatar).toBe('');
    });

    it('keeps accepting edits after one of them fails to save', async () => {
      installSettingsTable();
      const failing = jest
        .spyOn(SettingsService, 'set')
        .mockRejectedValueOnce(new Error('disk full'));

      await expect(SettingsService.updateCoachCustomPersona({ name: 'A' })).rejects.toThrow(
        'disk full'
      );
      failing.mockRestore();

      const next = await SettingsService.updateCoachCustomPersona({ name: 'B' });
      expect(next.name).toBe('B');
    });
  });

  describe('observe', () => {
    const observeRows = (rows: Partial<SettingRow>[]) => {
      mockDatabase.get.mockReturnValue({
        query: () => ({ observeWithColumns: () => of(rows) }),
      } as any);
    };

    it('emits the parsed value of the most recently updated row', (done) => {
      observeRows([
        { value: '{"name":"Old","voice":"v","avatar":""}', updatedAt: 1 },
        { value: '{"name":"New","voice":"v","avatar":""}', updatedAt: 2 },
      ]);

      SettingsService.observe(SETTINGS.coachCustomPersona).subscribe((value) => {
        expect(value.name).toBe('New');
        done();
      });
    });

    it('observes the value column so in-place writes emit', () => {
      const observeWithColumns = jest.fn(() => of([]));
      mockDatabase.get.mockReturnValue({
        query: () => ({ observeWithColumns }),
      } as any);

      SettingsService.observe(SETTINGS.coachCustomPersona).subscribe();

      expect(observeWithColumns).toHaveBeenCalledWith(['value']);
    });

    it('emits the default while nothing is stored', (done) => {
      observeRows([]);

      SettingsService.observe(SETTINGS.coachCustomPersona).subscribe((value) => {
        expect(value).toEqual(SETTINGS.coachCustomPersona.defaultValue);
        done();
      });
    });
  });

  describe('update', () => {
    it('stores the normalized result of the updater and returns it', async () => {
      const rows = installSettingsTable();

      const next = await SettingsService.update(SETTINGS.coachCustomPersona, (current) => ({
        ...current,
        name: '  Atlas ',
      }));

      expect(next.name).toBe('Atlas');
      expect(await SettingsService.get(SETTINGS.coachCustomPersona)).toEqual(next);
      expect(valuesFor(rows, COACH_CUSTOM_PERSONA_SETTING_TYPE)).toHaveLength(1);
    });

    it('runs overlapping updates of the same setting one after the other', async () => {
      installSettingsTable();
      const seen: string[] = [];

      await Promise.all([
        SettingsService.update(SETTINGS.coachCustomPersona, (current) => {
          seen.push(current.name);
          return { ...current, name: 'First' };
        }),
        SettingsService.update(SETTINGS.coachCustomPersona, (current) => {
          seen.push(current.name);
          return { ...current, name: `${current.name}-second` };
        }),
      ]);

      expect(seen).toEqual(['', 'First']);
      expect((await SettingsService.get(SETTINGS.coachCustomPersona)).name).toBe('First-second');
    });

    it('does not wait for an update of a different setting', async () => {
      installSettingsTable();
      const gate = deferred();
      const realGet = SettingsService.get.bind(SettingsService);
      jest
        .spyOn(SettingsService, 'get')
        .mockImplementation(((setting: { type: string }) =>
          setting.type === COACH_CUSTOM_PERSONA_SETTING_TYPE
            ? gate.promise.then(() => realGet(setting as any))
            : realGet(setting as any)) as any);

      const held = SettingsService.update(SETTINGS.coachCustomPersona, (current) => current);
      const other = await SettingsService.update(SETTINGS.freshStartState, (current) => current);

      expect(other).toEqual(SETTINGS.freshStartState.defaultValue);
      gate.resolve();
      await held;
      jest.restoreAllMocks();
    });

    it('waits for boot migrations before reading the setting', async () => {
      installSettingsTable();
      const boot = deferred();
      jest.mocked(waitForBootMigrations).mockReturnValueOnce(boot.promise);
      const get = jest.spyOn(SettingsService, 'get');

      const pending = SettingsService.update(SETTINGS.coachCustomPersona, (current) => current);
      await Promise.resolve();

      expect(get).not.toHaveBeenCalled();
      boot.resolve();
      await pending;
      expect(get).toHaveBeenCalledTimes(1);
      get.mockRestore();
    });
  });

  describe('on-device AI switch', () => {
    it('enableOnDeviceAi writes the switch and the engine in one write', async () => {
      const rows = installSettingsTable();
      const spy = jest.spyOn(SettingsService as any, 'setSettingValues');

      await SettingsService.enableOnDeviceAi('gguf');

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy.mock.calls[0][0]).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ type: USE_ON_DEVICE_AI_SETTING_TYPE, value: 'true' }),
          expect.objectContaining({ type: ON_DEVICE_ENGINE_SETTING_TYPE, value: 'gguf' }),
        ])
      );
      expect(valuesFor(rows, USE_ON_DEVICE_AI_SETTING_TYPE)).toEqual(['true']);
      expect(valuesFor(rows, ON_DEVICE_ENGINE_SETTING_TYPE)).toEqual(['gguf']);
      spy.mockRestore();
    });
  });

  describe('food search sources', () => {
    it('reads legacy values and writes provider lists in the same setting', async () => {
      const rows = installSettingsTable([{ type: 'food_search_source', value: 'both' }]);

      await expect(SettingsService.get(SETTINGS.foodSearchSource)).resolves.toBe(
        '["openfood","usda","musclog"]'
      );
      expect(valuesFor(rows, 'food_search_source')).toEqual(['both']);

      await SettingsService.set(SETTINGS.foodSearchSource, '["openfood","musclog"]');

      await expect(SettingsService.get(SETTINGS.foodSearchSource)).resolves.toBe(
        '["openfood","musclog"]'
      );
      expect(valuesFor(rows, 'food_search_source')).toEqual(['["openfood","musclog"]']);
    });
  });
});
