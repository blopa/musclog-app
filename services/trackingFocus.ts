import { settingEntry, SETTINGS } from '@/constants/settingDefinitions';
import {
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
} from '@/constants/settings';
import { type TrackingFocus } from '@/constants/trackingFocus';
import { SettingsService } from '@/database/services/SettingsService';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { inBackground } from '@/utils/inBackground';
import { focusSwitchPatch } from '@/utils/trackingFocusPreset';

export async function setTrackingFocus(next: TrackingFocus): Promise<void> {
  await SettingsService.updateSettingValues(async () => {
    const [currentFocus, navSlot1, navSlot2, navSlot3, homeActions, homeHeatmaps] =
      await Promise.all([
        SettingsService.get(SETTINGS.trackingFocus),
        SettingsService.get(SETTINGS.navSlot1),
        SettingsService.get(SETTINGS.navSlot2),
        SettingsService.get(SETTINGS.navSlot3),
        SettingsService.get(SETTINGS.homeActions),
        SettingsService.get(SETTINGS.homeHeatmaps),
      ]);

    const patch = focusSwitchPatch(
      {
        navSlot1,
        navSlot2,
        navSlot3,
        homeActions,
        homeHeatmaps,
      },
      currentFocus,
      next
    );

    const updates: { type: string; value: string }[] = [
      {
        type: SETTINGS.trackingFocus.type,
        value: SETTINGS.trackingFocus.serialize(next),
      },
    ];

    if (patch.navSlot1 !== undefined) {
      updates.push({ type: NAV_SLOT_1_SETTING_TYPE, value: patch.navSlot1 });
    }

    if (patch.navSlot2 !== undefined) {
      updates.push({ type: NAV_SLOT_2_SETTING_TYPE, value: patch.navSlot2 });
    }

    if (patch.navSlot3 !== undefined) {
      updates.push({ type: NAV_SLOT_3_SETTING_TYPE, value: patch.navSlot3 });
    }

    if (patch.homeActions !== undefined) {
      updates.push(settingEntry(SETTINGS.homeActions, patch.homeActions));
    }

    if (patch.homeHeatmaps !== undefined) {
      updates.push({
        type: SETTINGS.homeHeatmaps.type,
        value: SETTINGS.homeHeatmaps.serialize(patch.homeHeatmaps),
      });
    }

    return updates;
  });
  inBackground(refreshAllNotifications(), 'trackingFocus.refreshAllNotifications');
}
