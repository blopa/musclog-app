import { MAX_HOME_ACTIONS, parseHomeActions } from '@/constants/homeActions';
import { SETTINGS } from '@/constants/settingDefinitions';
import {
  HOME_ACTIONS_SETTING_TYPE,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
} from '@/constants/settings';
import { type TrackingFocus } from '@/constants/trackingFocus';
import { SettingsService } from '@/database/services/SettingsService';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { inBackground } from '@/utils/inBackground';
import { createSerialQueue } from '@/utils/serialQueue';
import { focusSwitchPatch } from '@/utils/trackingFocusPreset';

const trackingFocusQueue = createSerialQueue();

export function setTrackingFocus(next: TrackingFocus): Promise<void> {
  return trackingFocusQueue.run(async () => {
    const [currentFocus, navSlot1, navSlot2, navSlot3, homeActionsRaw, homeHeatmaps] =
      await Promise.all([
        SettingsService.get(SETTINGS.trackingFocus),
        SettingsService.getNavSlot(1),
        SettingsService.getNavSlot(2),
        SettingsService.getNavSlot(3),
        SettingsService.getHomeActions(),
        SettingsService.get(SETTINGS.homeHeatmaps),
      ]);

    const patch = focusSwitchPatch(
      {
        navSlot1,
        navSlot2,
        navSlot3,
        homeActions: parseHomeActions(homeActionsRaw),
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
      updates.push({
        type: HOME_ACTIONS_SETTING_TYPE,
        value: JSON.stringify(patch.homeActions.slice(0, MAX_HOME_ACTIONS)),
      });
    }

    if (patch.homeHeatmaps !== undefined) {
      updates.push({
        type: SETTINGS.homeHeatmaps.type,
        value: SETTINGS.homeHeatmaps.serialize(patch.homeHeatmaps),
      });
    }

    await SettingsService.setSettingValues(updates);
    inBackground(refreshAllNotifications(), 'trackingFocus.refreshAllNotifications');
  });
}
