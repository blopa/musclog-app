import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import {
  HOME_ACTIONS_SETTING_TYPE,
  HOME_HEATMAPS_SETTING_TYPE,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
  TRACKING_FOCUS_SETTING_TYPE,
} from '@/constants/settings';
import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import Setting from '@/database/models/Setting';
import { FOCUS_PRESETS } from '@/utils/trackingFocusPreset';

let SettingsService: typeof import('@/database/services/SettingsService').SettingsService;
let setTrackingFocus: typeof import('@/services/trackingFocus').setTrackingFocus;

beforeAll(() => {
  jest.unmock('@/database/services/SettingsService');
  ({ SettingsService } = require('@/database/services/SettingsService'));
  ({ setTrackingFocus } = require('@/services/trackingFocus'));
});

afterEach(() => {
  jest.restoreAllMocks();
});

jest.mock('@/services/notificationRefresh', () => ({
  refreshAllNotifications: jest.fn(async () => undefined),
}));

const mockRefreshAllNotifications = jest.mocked(
  require('@/services/notificationRefresh').refreshAllNotifications
);

const readSettings = async () =>
  database
    .get<Setting>('settings')
    .query(Q.where('deleted_at', Q.eq(null)))
    .fetch();

const valuesByType = async () => {
  const rows = await readSettings();
  return Object.fromEntries(rows.map((row) => [row.type, row.value]));
};

const seedSettings = async (values: Record<string, string>) =>
  database.write(async () => {
    for (const [type, value] of Object.entries(values)) {
      await database.get<Setting>('settings').create((record) => {
        record.type = type as Setting['type'];
        record.value = value;
        record.createdAt = 1;
        record.updatedAt = 1;
      });
    }
  });

describe('setTrackingFocus with the Loki database', () => {
  it('commits focus and presets in exactly one batch, including mixed creates and updates', async () => {
    await seedSettings({
      [TRACKING_FOCUS_SETTING_TYPE]: 'both',
      [NAV_SLOT_2_SETTING_TYPE]: FOCUS_PRESETS.both.navSlot2,
    });

    const batch = jest.spyOn(database, 'batch');
    await setTrackingFocus('nutrition');

    expect(batch).toHaveBeenCalledTimes(1);
    expect(await valuesByType()).toMatchObject({
      [TRACKING_FOCUS_SETTING_TYPE]: 'nutrition',
      [NAV_SLOT_1_SETTING_TYPE]: FOCUS_PRESETS.nutrition.navSlot1,
      [NAV_SLOT_2_SETTING_TYPE]: FOCUS_PRESETS.nutrition.navSlot2,
      [HOME_ACTIONS_SETTING_TYPE]: JSON.stringify(FOCUS_PRESETS.nutrition.homeActions),
      [HOME_HEATMAPS_SETTING_TYPE]: FOCUS_PRESETS.nutrition.homeHeatmaps,
    });
    await expect(SettingsService.get(SETTINGS.trackingFocus)).resolves.toBe('nutrition');
    await expect(SettingsService.get(SETTINGS.navSlot3)).resolves.toBe(
      FOCUS_PRESETS.nutrition.navSlot3
    );
    batch.mockRestore();
  });

  it('keeps every setting on adapter failure, then retries to nutrition focus and shortcuts', async () => {
    await seedSettings({
      [TRACKING_FOCUS_SETTING_TYPE]: 'both',
      [NAV_SLOT_1_SETTING_TYPE]: FOCUS_PRESETS.both.navSlot1,
      [NAV_SLOT_2_SETTING_TYPE]: FOCUS_PRESETS.both.navSlot2,
      [NAV_SLOT_3_SETTING_TYPE]: FOCUS_PRESETS.both.navSlot3,
      [HOME_ACTIONS_SETTING_TYPE]: JSON.stringify(FOCUS_PRESETS.both.homeActions),
      [HOME_HEATMAPS_SETTING_TYPE]: FOCUS_PRESETS.both.homeHeatmaps,
    });
    const previous = await valuesByType();
    const adapter = database.adapter as unknown as { batch: (...args: unknown[]) => Promise<void> };
    const adapterBatch = jest.spyOn(adapter, 'batch').mockRejectedValueOnce(new Error('disk full'));

    await expect(setTrackingFocus('nutrition')).rejects.toThrow('disk full');
    expect(await valuesByType()).toEqual(previous);
    expect(mockRefreshAllNotifications).not.toHaveBeenCalled();

    adapterBatch.mockRestore();
    const batch = jest.spyOn(database, 'batch');
    await setTrackingFocus('nutrition');

    expect(batch).toHaveBeenCalledTimes(1);
    expect(await valuesByType()).toMatchObject({
      [TRACKING_FOCUS_SETTING_TYPE]: 'nutrition',
      [NAV_SLOT_1_SETTING_TYPE]: FOCUS_PRESETS.nutrition.navSlot1,
      [NAV_SLOT_2_SETTING_TYPE]: FOCUS_PRESETS.nutrition.navSlot2,
      [NAV_SLOT_3_SETTING_TYPE]: FOCUS_PRESETS.nutrition.navSlot3,
      [HOME_ACTIONS_SETTING_TYPE]: JSON.stringify(FOCUS_PRESETS.nutrition.homeActions),
      [HOME_HEATMAPS_SETTING_TYPE]: FOCUS_PRESETS.nutrition.homeHeatmaps,
    });
    expect(mockRefreshAllNotifications).toHaveBeenCalledTimes(1);
    batch.mockRestore();
  });

  it('reads an earlier queued setting update before applying the focus presets', async () => {
    await seedSettings({
      [TRACKING_FOCUS_SETTING_TYPE]: 'both',
      [NAV_SLOT_1_SETTING_TYPE]: FOCUS_PRESETS.both.navSlot1,
      [NAV_SLOT_2_SETTING_TYPE]: FOCUS_PRESETS.both.navSlot2,
      [NAV_SLOT_3_SETTING_TYPE]: FOCUS_PRESETS.both.navSlot3,
      [HOME_ACTIONS_SETTING_TYPE]: JSON.stringify(FOCUS_PRESETS.both.homeActions),
      [HOME_HEATMAPS_SETTING_TYPE]: FOCUS_PRESETS.both.homeHeatmaps,
    });

    await Promise.all([
      SettingsService.set(SETTINGS.navSlot1, 'notes'),
      setTrackingFocus('nutrition'),
    ]);

    const rows = await readSettings();
    expect(await SettingsService.get(SETTINGS.trackingFocus)).toBe('nutrition');
    expect(await SettingsService.get(SETTINGS.navSlot1)).toBe('notes');
    expect(rows.filter((row) => row.type === NAV_SLOT_1_SETTING_TYPE)).toHaveLength(1);
    expect(rows.filter((row) => row.type === TRACKING_FOCUS_SETTING_TYPE)).toHaveLength(1);
  });

  it('preserves an existing customized navigation row when the atomic write fails', async () => {
    await seedSettings({
      [TRACKING_FOCUS_SETTING_TYPE]: 'both',
      [NAV_SLOT_1_SETTING_TYPE]: 'notes',
      [NAV_SLOT_2_SETTING_TYPE]: FOCUS_PRESETS.both.navSlot2,
      [NAV_SLOT_3_SETTING_TYPE]: FOCUS_PRESETS.both.navSlot3,
      [HOME_ACTIONS_SETTING_TYPE]: JSON.stringify(FOCUS_PRESETS.both.homeActions),
      [HOME_HEATMAPS_SETTING_TYPE]: FOCUS_PRESETS.both.homeHeatmaps,
    });
    const previous = await valuesByType();
    const adapter = database.adapter as unknown as { batch: (...args: unknown[]) => Promise<void> };
    const adapterBatch = jest.spyOn(adapter, 'batch').mockRejectedValueOnce(new Error('disk full'));

    await expect(setTrackingFocus('nutrition')).rejects.toThrow('disk full');

    expect(await valuesByType()).toEqual(previous);
    expect((await readSettings()).find((row) => row.type === NAV_SLOT_1_SETTING_TYPE)?.value).toBe(
      'notes'
    );
    adapterBatch.mockRestore();
  });
});
