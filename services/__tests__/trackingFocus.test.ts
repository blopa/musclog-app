import { SETTINGS } from '@/constants/settingDefinitions';
import {
  HOME_ACTIONS_SETTING_TYPE,
  HOME_HEATMAPS_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  TRACKING_FOCUS_SETTING_TYPE,
} from '@/constants/settings';
import { setTrackingFocus } from '@/services/trackingFocus';
import { FOCUS_PRESETS } from '@/utils/trackingFocusPreset';

const mockGet = jest.fn();
const mockGetNavSlot = jest.fn();
const mockGetHomeActions = jest.fn();
const mockUpdateSettingValues = jest.fn();
const mockSetSettingValues = jest.fn();
const mockRefreshAllNotifications = jest.fn();

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: (...args: unknown[]) =>
      args[0] === require('@/constants/settingDefinitions').SETTINGS.homeActions
        ? mockGetHomeActions()
        : mockGet(...args),
    getNavSlot: (...args: unknown[]) => mockGetNavSlot(...args),
    updateSettingValues: (...args: unknown[]) => mockUpdateSettingValues(...args),
  },
}));

jest.mock('@/services/notificationRefresh', () => ({
  refreshAllNotifications: () => mockRefreshAllNotifications(),
}));

describe('setTrackingFocus', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateSettingValues.mockImplementation(async (readUpdates: () => Promise<unknown[]>) => {
      mockSetSettingValues(await readUpdates());
    });
    mockRefreshAllNotifications.mockResolvedValue(undefined);
  });

  it('reads current state, writes tracking_focus and changed preset fields in one call, and refreshes notifications', async () => {
    mockGet.mockImplementation(async (def: unknown) => {
      if (def === SETTINGS.trackingFocus) {
        return 'both';
      }
      if (def === SETTINGS.homeHeatmaps) {
        return FOCUS_PRESETS.both.homeHeatmaps;
      }
      return undefined;
    });
    mockGetNavSlot.mockImplementation(async (slot: 1 | 2 | 3) => {
      if (slot === 1) {
        return FOCUS_PRESETS.both.navSlot1;
      }
      if (slot === 2) {
        return FOCUS_PRESETS.both.navSlot2;
      }
      return FOCUS_PRESETS.both.navSlot3;
    });
    mockGetHomeActions.mockResolvedValue(FOCUS_PRESETS.both.homeActions);

    await setTrackingFocus('workout');

    expect(mockGet).toHaveBeenCalledWith(SETTINGS.trackingFocus);
    expect(mockGet).toHaveBeenCalledWith(SETTINGS.homeHeatmaps);
    expect(mockGetNavSlot).toHaveBeenCalledWith(1);
    expect(mockGetNavSlot).toHaveBeenCalledWith(2);
    expect(mockGetNavSlot).toHaveBeenCalledWith(3);
    expect(mockGetHomeActions).toHaveBeenCalledTimes(1);

    expect(mockUpdateSettingValues).toHaveBeenCalledTimes(1);
    expect(mockUpdateSettingValues).toHaveBeenCalledWith(expect.any(Function));
    expect(mockSetSettingValues).toHaveBeenCalledTimes(1);
    expect(mockSetSettingValues).toHaveBeenCalledWith([
      { type: TRACKING_FOCUS_SETTING_TYPE, value: 'workout' },
      { type: NAV_SLOT_2_SETTING_TYPE, value: FOCUS_PRESETS.workout.navSlot2 },
      {
        type: HOME_ACTIONS_SETTING_TYPE,
        value: JSON.stringify(FOCUS_PRESETS.workout.homeActions),
      },
      { type: HOME_HEATMAPS_SETTING_TYPE, value: FOCUS_PRESETS.workout.homeHeatmaps },
    ]);
    expect(mockRefreshAllNotifications).toHaveBeenCalledTimes(1);
  });

  it('preserves customized navSlot, homeActions, and homeHeatmaps by omitting them from updates', async () => {
    mockGet.mockImplementation(async (def: unknown) => {
      if (def === SETTINGS.trackingFocus) {
        return 'both';
      }
      if (def === SETTINGS.homeHeatmaps) {
        return 'both';
      }
      return undefined;
    });
    mockGetNavSlot.mockImplementation(async (slot: 1 | 2 | 3) => {
      if (slot === 1) {
        return 'notes';
      }
      if (slot === 2) {
        return 'progress';
      }
      return 'profile';
    });
    mockGetHomeActions.mockResolvedValue(['start_workout', 'add_note']);

    await setTrackingFocus('nutrition');

    expect(mockUpdateSettingValues).toHaveBeenCalledTimes(1);
    expect(mockSetSettingValues).toHaveBeenCalledTimes(1);
    expect(mockSetSettingValues).toHaveBeenCalledWith([
      { type: TRACKING_FOCUS_SETTING_TYPE, value: 'nutrition' },
    ]);
    expect(mockRefreshAllNotifications).toHaveBeenCalledTimes(1);
  });
});
