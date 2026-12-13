import { render, waitFor } from '@testing-library/react';
import { createElement } from 'react';

import { NutritionService } from '@/database/services/NutritionService';
import { skinIdOf } from '@/theme.registry';
import { themeColorsById } from '@/theme.tokens';
import { resolveSkin } from '@/utils/skin';
import { WidgetSync } from '@/widgets/WidgetSync';

const mockCycleSnapshot = jest.fn();
const mockCycleTimeline = jest.fn();
const mockNutritionSnapshot = jest.fn();
const mockNutritionTimeline = jest.fn();
const mockCameraSnapshot = jest.fn();
const mockReadCycleInputs = jest.fn();
const mockReport = jest.fn();
const mockTranslate = (key: string) => key;
function widgetTestTheme(id: 'kinetic-depth' | 'kinetic-retro' | 'kinetic-retro-light') {
  const colors = themeColorsById[id];
  const skin = resolveSkin(skinIdOf(id) === 'memphis' ? 'memphis' : 'flat', {
    card: colors.background.card,
    ink: colors.text.primary,
    inkSecondary: colors.text.secondary,
  });
  return { colors, skin };
}
let mockTheme = widgetTestTheme('kinetic-depth');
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
const mockActivitySnapshot = jest.fn();
const mockActivityTimeline = jest.fn();
const mockActivityDays = jest.fn();

jest.mock('@/widgets/activityWidgetData', () => ({
  loadActivityWidgetDays: () => mockActivityDays(),
  subscribeToActivityChanges: () => jest.fn(),
}));
jest.mock('@/widgets/ActivityHeatmapWidget', () => ({
  __esModule: true,
  default: {
    updateSnapshot: (...args: unknown[]) => mockActivitySnapshot(...args),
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
beforeEach(() => {
  jest.clearAllMocks();
  mockSettings = { isLoading: false, appLockScopes: [] };
  mockTheme = widgetTestTheme('kinetic-depth');
  mockReadCycleInputs.mockResolvedValue({ lockScopes: [], elapsedDay: 12 });
  mockActivityDays.mockResolvedValue({ workouts: [], nutrition: [] });
  jest.mocked(NutritionService.getDailyNutrients).mockResolvedValue({
    calories: 100,
    protein: 10,
    carbs: 10,
    fat: 4,
    fiber: 0,
  } as Awaited<ReturnType<typeof NutritionService.getDailyNutrients>>);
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

it.each(['android', 'ios'])(
  'refreshes all four widgets when switching themes on %s',
  async (platform) => {
    const { Platform } = jest.requireMock('react-native');
    Platform.OS = platform;
    const view = render(createElement(WidgetSync));
    const dailyCalls =
      platform === 'ios'
        ? [mockNutritionTimeline, mockCycleTimeline, mockActivityTimeline]
        : [mockNutritionSnapshot, mockCycleSnapshot, mockActivitySnapshot];

    for (const id of ['kinetic-retro', 'kinetic-retro-light', 'kinetic-depth'] as const) {
      const isRetro = id !== 'kinetic-depth';
      mockTheme = widgetTestTheme(id);
      view.rerender(createElement(WidgetSync));
      await waitFor(() => {
        const expectedBackground = mockTheme.colors.background.primary;
        const checkPalette = (snapshot: { palette: Record<string, unknown> }) => {
          expect(snapshot.palette.background).toBe(expectedBackground);
          if (isRetro) {
            expect(snapshot.palette.retro).toMatchObject({
              outline: mockTheme.colors.text.primary,
              offset: 4,
              outlineWidth: 2,
            });
          } else {
            expect(snapshot.palette).not.toHaveProperty('retro');
          }
        };
        for (const spy of dailyCalls) {
          expect(spy).toHaveBeenCalled();
          const latest = spy.mock.calls.at(-1)?.[0];
          if (platform === 'ios') {
            expect(latest).toHaveLength(2);
            latest.forEach((entry: { props: Parameters<typeof checkPalette>[0] }) => {
              checkPalette(entry.props);
            });
          } else {
            checkPalette(latest);
          }
        }
        expect(mockCameraSnapshot).toHaveBeenCalled();
        checkPalette(mockCameraSnapshot.mock.calls.at(-1)?.[0]);
      });
    }
  }
);
