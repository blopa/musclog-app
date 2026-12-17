import { render, waitFor } from '@testing-library/react';
import { createElement } from 'react';

import { NutritionService } from '@/database/services/NutritionService';
import { widgetEvents } from '@/utils/widgetEvents';
import { WidgetSync } from '@/widgets/WidgetSync';

const mockCycleSnapshot = jest.fn();
const mockCycleTimeline = jest.fn();
const mockNutritionSnapshot = jest.fn();
const mockNutritionTimeline = jest.fn();
const mockCameraSnapshot = jest.fn();
const mockReadCycleInputs = jest.fn();
const mockReport = jest.fn();
const mockTranslate = (key: string) => key;
const mockTheme = { colors: {} };
let mockSettings = {
  isLoading: false,
  appLockScopes: [] as string[],
};

jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  Platform: { OS: 'android' },
  AppState: { addEventListener: () => ({ remove: jest.fn() }) },
}));
jest.mock('expo-asset', () => ({ Asset: {} }));
jest.mock('expo-file-system', () => ({ File: {} }));
jest.mock('expo-widgets', () => ({ widgetsDirectory: null }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: mockTranslate, i18n: { language: 'en-US' } }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}));
jest.mock('@/context/ThemeContext', () => ({ useThemeContext: () => ({ theme: mockTheme }) }));
jest.mock('@/hooks/useLocalToday', () => ({ useLocalToday: () => 0 }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/database/dbReady', () => ({ waitForDbReady: async () => {} }));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getDailyNutrients: jest.fn() },
}));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getGoalForDate: async () => null },
}));
jest.mock('@/database/services/NutritionTargetService', () => ({ NutritionTargetService: {} }));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockReport(...args),
}));
const mockActivityTimeline = jest.fn();
const mockActivityDays = jest.fn();

jest.mock('@/widgets/activityWidgetData', () => ({
  loadActivityWidgetDays: () => mockActivityDays(),
  subscribeToActivityChanges: () => jest.fn(),
}));
jest.mock('@/widgets/ActivityHeatmapWidget', () => ({
  __esModule: true,
  default: {
    updateSnapshot: jest.fn(),
    updateTimeline: (...args: unknown[]) => mockActivityTimeline(...args),
  },
}));
jest.mock('@/widgets/cycleWidgetData', () => ({
  loadCycleWidgetInputs: () => mockReadCycleInputs(),
  subscribeToCycleChanges: () => jest.fn(),
}));
jest.mock('@/widgets/CycleWidget', () => ({
  __esModule: true,
  default: {
    updateSnapshot: (...args: unknown[]) => mockCycleSnapshot(...args),
    updateTimeline: (...args: unknown[]) => mockCycleTimeline(...args),
  },
}));
jest.mock('@/widgets/NutritionWidget', () => ({
  __esModule: true,
  default: {
    updateSnapshot: (...args: unknown[]) => mockNutritionSnapshot(...args),
    updateTimeline: (...args: unknown[]) => mockNutritionTimeline(...args),
  },
}));
jest.mock('@/widgets/SmartCameraWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: (...args: unknown[]) => mockCameraSnapshot(...args) },
}));
jest.mock('@/widgets/widgetSnapshot', () => ({
  widgetPalette: () => ({}),
  buildNutritionWidgetSnapshot: () => ({ value: 'nutrition' }),
  expiredWidgetSnapshot: () => ({ value: '' }),
  widgetColorWithAlpha: (color: string) => color,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockSettings = { isLoading: false, appLockScopes: [] };
  mockReadCycleInputs.mockResolvedValue({ lockScopes: [], elapsedDay: 12 });
  mockActivityDays.mockResolvedValue({ workoutDays: [], mealDays: [] });
  jest.mocked(NutritionService.getDailyNutrients).mockResolvedValue({} as never);
});

it.each(['android', 'ios'])(
  'hides the cycle day under a lock despite nutrition failure on %s',
  async (platform) => {
    const { Platform } = jest.requireMock('react-native');
    Platform.OS = platform;
    const latestCycle = () =>
      platform === 'ios'
        ? mockCycleTimeline.mock.calls.at(-1)?.[0][0].props
        : mockCycleSnapshot.mock.calls.at(-1)?.[0];
    const view = render(createElement(WidgetSync));
    await waitFor(() => expect(latestCycle()?.value).toBe('12'));

    jest
      .mocked(NutritionService.getDailyNutrients)
      .mockRejectedValue(new Error('nutrition failed'));
    mockReadCycleInputs.mockResolvedValue({ lockScopes: ['cycle'], elapsedDay: null });
    mockSettings = { ...mockSettings, appLockScopes: ['cycle'] };
    view.rerender(createElement(WidgetSync));
    await waitFor(() => expect(latestCycle()?.value).toBe(''));
    expect(latestCycle().state).toBe('private');
  }
);

it('publishes the private fallback while nutrition never finishes', async () => {
  jest.mocked(NutritionService.getDailyNutrients).mockImplementation(() => new Promise(() => {}));
  mockReadCycleInputs.mockRejectedValue(new Error('cycle read failed'));
  const { Platform } = jest.requireMock('react-native');
  Platform.OS = 'android';
  render(createElement(WidgetSync));
  await waitFor(() =>
    expect(mockCycleSnapshot).toHaveBeenCalledWith(
      expect.objectContaining({ value: '', caption: 'widgets.cycle.privateCaption' })
    )
  );
  expect(mockNutritionSnapshot).not.toHaveBeenCalled();
  expect(mockCameraSnapshot).toHaveBeenCalled();
});

it('keeps the other widgets publishing when the activity read fails', async () => {
  mockActivityDays.mockRejectedValue(new Error('activity read failed'));
  const { Platform } = jest.requireMock('react-native');
  Platform.OS = 'android';
  render(createElement(WidgetSync));
  await waitFor(() => expect(mockCycleSnapshot).toHaveBeenCalled());
  await waitFor(() =>
    expect(mockReport).toHaveBeenCalledWith(expect.any(Error), 'widgets.refresh', {
      showSnackbar: false,
    })
  );
  expect(mockActivityTimeline).not.toHaveBeenCalled();
  expect(mockCameraSnapshot).toHaveBeenCalled();
});

it('keeps widgets updating after widgetEvents.emitReset() and discards stale pre-reset reads', async () => {
  const { Platform } = jest.requireMock('react-native');
  Platform.OS = 'android';
  let resolveStaleRead!: (value: unknown) => void;
  jest
    .mocked(NutritionService.getDailyNutrients)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveStaleRead = resolve;
        })
    )
    .mockResolvedValue({} as never);

  render(createElement(WidgetSync));
  await waitFor(() => expect(NutritionService.getDailyNutrients).toHaveBeenCalledTimes(1));

  widgetEvents.emitReset();
  resolveStaleRead({ stale: true });
  await Promise.resolve();
  expect(mockNutritionSnapshot).not.toHaveBeenCalled();

  widgetEvents.emitNutritionWidgetUpdate();
  await waitFor(() => expect(mockNutritionSnapshot).toHaveBeenCalledTimes(1));
});
