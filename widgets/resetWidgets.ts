import { Platform } from 'react-native';

import i18n from '@/lang/lang';
import { handleError } from '@/utils/handleError';
import { widgetEvents } from '@/utils/widgetEvents';

import { INITIAL_ACTIVITY_SNAPSHOT } from './activityWidgetSnapshot';
import { INITIAL_BALANCE_SNAPSHOT } from './balanceWidgetSnapshot';
import { INITIAL_CYCLE_SNAPSHOT } from './cycleWidgetSnapshot';
import {
  INITIAL_CAMERA_SNAPSHOT,
  INITIAL_LOG_FOOD_SNAPSHOT,
  INITIAL_NUTRITION_SNAPSHOT,
} from './widgetSnapshot';

export async function resetWidgets(): Promise<void> {
  widgetEvents.emitReset();
  const refreshMessage = i18n.t('widgets.refresh');
  // Defer native view evaluation until reset; importing the database must not initialize widget UI.
  const clear = [
    () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const widget = (require('./NutritionWidget') as typeof import('./NutritionWidget')).default;
      widget.updateSnapshot({ ...INITIAL_NUTRITION_SNAPSHOT, refreshMessage });
    },
    () => {
      const widget = // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require('./NutritionCompactWidget') as typeof import('./NutritionCompactWidget')).default;
      widget.updateSnapshot({ ...INITIAL_NUTRITION_SNAPSHOT, refreshMessage });
    },
    () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const widget = (require('./SmartCameraWidget') as typeof import('./SmartCameraWidget'))
        .default;
      widget.updateSnapshot({ ...INITIAL_CAMERA_SNAPSHOT, label: i18n.t('widgets.smartCamera') });
    },
    () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const widget = (require('./LogFoodWidget') as typeof import('./LogFoodWidget')).default;
      widget.updateSnapshot({ ...INITIAL_LOG_FOOD_SNAPSHOT, label: i18n.t('widgets.logFood') });
    },
    () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const widget = (require('./CycleWidget') as typeof import('./CycleWidget')).default;
      widget.updateSnapshot({
        ...INITIAL_CYCLE_SNAPSHOT,
        caption: refreshMessage,
        refreshMessage,
      });
    },
    () => {
      const widget = // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require('./ActivityHeatmapWidget') as typeof import('./ActivityHeatmapWidget')).default;
      widget.updateSnapshot({ ...INITIAL_ACTIVITY_SNAPSHOT, refreshMessage });
    },
    () => {
      const widget = // eslint-disable-next-line @typescript-eslint/no-require-imports
        (require('./BalanceScoresWidget') as typeof import('./BalanceScoresWidget')).default;
      widget.updateSnapshot({
        ...INITIAL_BALANCE_SNAPSHOT,
        message: refreshMessage,
        refreshMessage,
      });
    },
    () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { widgetsDirectory } = require('expo-widgets') as typeof import('expo-widgets');
      if (Platform.OS !== 'android' || !widgetsDirectory) {
        return;
      }

      const { pruneStickers, STICKER_PREFIXES } =
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        require('./scoreStickers') as typeof import('./scoreStickers');
      for (const owner of Object.keys(STICKER_PREFIXES) as (keyof typeof STICKER_PREFIXES)[]) {
        pruneStickers(owner, [], widgetsDirectory);
      }
    },
  ];
  for (const reset of clear) {
    try {
      reset();
    } catch (error) {
      handleError(error, 'widgets.reset', { showSnackbar: false });
    }
  }
}
