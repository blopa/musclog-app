import { Platform } from 'react-native';

import { widgetEvents } from '@/utils/widgetEvents';
import { handleError } from '@/utils/handleError';

import ActivityHeatmapWidget from '../ActivityHeatmapWidget';
import { INITIAL_ACTIVITY_SNAPSHOT } from '../activityWidgetSnapshot';
import BalanceScoresWidget from '../BalanceScoresWidget';
import { INITIAL_BALANCE_SNAPSHOT } from '../balanceWidgetSnapshot';
import CycleWidget from '../CycleWidget';
import { INITIAL_CYCLE_SNAPSHOT } from '../cycleWidgetSnapshot';
import LogFoodWidget from '../LogFoodWidget';
import NutritionCompactWidget from '../NutritionCompactWidget';
import NutritionWidget from '../NutritionWidget';
import { resetWidgets } from '../resetWidgets';
import SmartCameraWidget from '../SmartCameraWidget';
import {
  INITIAL_CAMERA_SNAPSHOT,
  INITIAL_LOG_FOOD_SNAPSHOT,
  INITIAL_NUTRITION_SNAPSHOT,
} from '../widgetSnapshot';

jest.mock('../ActivityHeatmapWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../CycleWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../NutritionWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../NutritionCompactWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../LogFoodWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../SmartCameraWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
jest.mock('../BalanceScoresWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn() },
}));
const mockPruneStickers = jest.fn();

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('expo-widgets', () => ({ widgetsDirectory: 'file:///widgets' }));
jest.mock('../scoreStickers', () => ({
  STICKER_PREFIXES: { balance: '', nutrition: '', cycle: '' },
  pruneStickers: (...args: unknown[]) => mockPruneStickers(...args),
}));

beforeEach(() => jest.clearAllMocks());

it('invalidates pending refreshes before clearing every persisted widget snapshot', async () => {
  const reset = jest.fn();
  const unsubscribe = widgetEvents.onReset(reset);
  await resetWidgets();
  expect(reset).toHaveBeenCalledTimes(1);
  expect(NutritionWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_NUTRITION_SNAPSHOT);
  expect(NutritionCompactWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_NUTRITION_SNAPSHOT);
  expect(SmartCameraWidget.updateSnapshot).toHaveBeenCalledWith({
    ...INITIAL_CAMERA_SNAPSHOT,
    label: 'Smart camera',
  });
  expect(LogFoodWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_LOG_FOOD_SNAPSHOT);
  expect(CycleWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_CYCLE_SNAPSHOT);
  expect(ActivityHeatmapWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_ACTIVITY_SNAPSHOT);
  expect(BalanceScoresWidget.updateSnapshot).toHaveBeenCalledWith(INITIAL_BALANCE_SNAPSHOT);
  expect(reset.mock.invocationCallOrder[0]).toBeLessThan(
    (NutritionWidget.updateSnapshot as jest.Mock).mock.invocationCallOrder[0]
  );
  unsubscribe();
});

it('reports a native widget failure while clearing the other widget and allowing data reset', async () => {
  const error = new Error('Widget host unavailable');
  (NutritionWidget.updateSnapshot as jest.Mock).mockImplementationOnce(() => {
    throw error;
  });
  await expect(resetWidgets()).resolves.toBeUndefined();
  expect(SmartCameraWidget.updateSnapshot).toHaveBeenCalledWith({
    ...INITIAL_CAMERA_SNAPSHOT,
    label: 'Smart camera',
  });
  expect(handleError).toHaveBeenCalledWith(error, 'widgets.reset', { showSnackbar: false });
});

it('removes the drawn pictures of every widget on Android', async () => {
  const platform = Platform.OS;
  Platform.OS = 'android';

  await resetWidgets();

  Platform.OS = platform;
  expect(mockPruneStickers.mock.calls).toEqual(
    ['balance', 'nutrition', 'cycle'].map((owner) => [owner, [], 'file:///widgets'])
  );
});
