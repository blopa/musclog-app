import { render, waitFor } from '@testing-library/react';
import { isPlated } from 'platework/src/theme/skin';
import { createElement } from 'react';

import type { ThemeId } from '@/constants/settings';
import { NutritionService } from '@/database/services/NutritionService';
import { resolveTheme } from '@/theme';
import { widgetEvents } from '@/utils/widgetEvents';
import { WidgetSync } from '@/widgets/WidgetSync';

const mockCycleSnapshot = jest.fn();
const mockCycleTimeline = jest.fn();
const mockNutritionSnapshot = jest.fn();
const mockNutritionTimeline = jest.fn();
const mockCameraSnapshot = jest.fn();
const mockLogFoodSnapshot = jest.fn();
const mockReadCycleInputs = jest.fn();
const mockReport = jest.fn();
const mockTranslate = (key: string) => key;
const mockCopyShortcutArtwork = jest.fn();
let mockTheme = resolveTheme('kinetic-depth');
let mockSettings = {
  isLoading: false,
  appLockScopes: [] as string[],
  energyUnit: 'kcal' as 'kcal' | 'kj',
  intuitiveEatingMode: false,
};

jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  Platform: { OS: 'android' },
  AppState: { addEventListener: () => ({ remove: jest.fn() }) },
}));
jest.mock('expo-asset', () => ({ Asset: {} }));
jest.mock('expo-file-system', () => ({ File: {} }));
jest.mock('expo-widgets', () => ({ widgetsDirectory: '/widgets' }));
jest.mock('@/widgets/cameraArtwork', () => ({
  copyShortcutArtwork: (...args: unknown[]) => mockCopyShortcutArtwork(...args),
}));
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
jest.mock('@/widgets/BalanceScoresWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn(), updateTimeline: jest.fn() },
}));
jest.mock('@/widgets/balanceWidgetData', () => ({
  loadBalanceWidgetEntries: async () => [],
  subscribeToBalanceChanges: () => jest.fn(),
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
jest.mock('@/widgets/NutritionCompactWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: jest.fn(), updateTimeline: jest.fn() },
}));
jest.mock('@/widgets/SmartCameraWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: (...args: unknown[]) => mockCameraSnapshot(...args) },
}));
jest.mock('@/widgets/LogFoodWidget', () => ({
  __esModule: true,
  default: { updateSnapshot: (...args: unknown[]) => mockLogFoodSnapshot(...args) },
}));
const TILE_LAYERS = {
  plateEdge: 'file:///plate-edge.png',
  plate: 'file:///plate.png',
  edge: 'file:///edge.png',
  face: 'file:///face.png',
};
const CAMERA_LAYERS = {
  ...TILE_LAYERS,
  markShadow: 'file:///mark-shadow.png',
  markEdge: 'file:///mark-edge.png',
  mark: 'file:///mark.png',
};
const FOOD_LAYERS = {
  ...TILE_LAYERS,
  markShadow: 'file:///food-mark-shadow.png',
  markEdge: 'file:///food-mark-edge.png',
  mark: 'file:///food-mark.png',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSettings = {
    isLoading: false,
    appLockScopes: [],
    energyUnit: 'kcal',
    intuitiveEatingMode: false,
  };
  mockTheme = resolveTheme('kinetic-depth');
  mockCopyShortcutArtwork.mockResolvedValue({
    camera: { imageUri: 'file:///camera.png', layers: CAMERA_LAYERS },
    logFood: { imageUri: 'file:///log-food.png', layers: FOOD_LAYERS },
  });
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

it.each(['android', 'ios'])(
  'publishes the log food tile in the current palette on %s',
  async (platform) => {
    const { Platform } = jest.requireMock('react-native');
    Platform.OS = platform;
    render(createElement(WidgetSync));
    await waitFor(() =>
      expect(mockLogFoodSnapshot).toHaveBeenCalledWith(
        expect.objectContaining({
          label: 'widgets.logFood',
          url: 'com.werules.logger://?action=open-add-food',
          palette: expect.objectContaining({ background: expect.any(String) }),
        })
      )
    );
  }
);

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
  'refreshes all four widgets when switching Plated style or palette on %s',
  async (platform) => {
    const { Platform } = jest.requireMock('react-native');
    Platform.OS = platform;
    const view = render(createElement(WidgetSync));
    const dailyCalls =
      platform === 'ios'
        ? [mockNutritionTimeline, mockCycleTimeline, mockActivityTimeline]
        : [mockNutritionSnapshot, mockCycleSnapshot, mockActivitySnapshot];

    const looks: [ThemeId, boolean][] = [
      ['kinetic-retro', true],
      ['kinetic-retro-light', true],
      ['kinetic-scope', true],
      ['kinetic-scope', false],
      ['kinetic-retro', false],
    ];
    for (const [id, plated] of looks) {
      mockTheme = resolveTheme(id, { isPlated: plated });
      const { skin } = mockTheme;
      view.rerender(createElement(WidgetSync));
      await waitFor(() => {
        const expectedBackground = mockTheme.colors.background.primary;
        const checkPalette = (snapshot: { palette: Record<string, unknown> }) => {
          expect(snapshot.palette.background).toBe(expectedBackground);
          if (plated && isPlated(skin)) {
            expect(snapshot.palette.retro).toMatchObject({
              activity: { activeFill: skin.tones.primary.fill },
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

it('publishes each shortcut tile with its own artwork', async () => {
  const { Platform } = jest.requireMock('react-native');
  Platform.OS = 'android';
  render(createElement(WidgetSync));

  await waitFor(() => {
    expect(mockCameraSnapshot).toHaveBeenCalled();
    expect(mockLogFoodSnapshot).toHaveBeenCalled();
  });

  expect(mockCameraSnapshot.mock.calls.at(-1)?.[0]).toMatchObject({
    imageUri: 'file:///camera.png',
    layers: CAMERA_LAYERS,
  });
  expect(mockLogFoodSnapshot.mock.calls.at(-1)?.[0]).toMatchObject({
    imageUri: 'file:///log-food.png',
    layers: FOOD_LAYERS,
  });
  expect(mockCopyShortcutArtwork.mock.calls.length).toBeLessThanOrEqual(1);
});

it('does not re-push static shortcut widgets when energyUnit or intake.isHidden changes', async () => {
  const { Platform } = jest.requireMock('react-native');
  Platform.OS = 'android';
  const view = render(createElement(WidgetSync));

  await waitFor(() => {
    expect(mockNutritionSnapshot).toHaveBeenCalledTimes(1);
    expect(mockCameraSnapshot).toHaveBeenCalledTimes(1);
    expect(mockLogFoodSnapshot).toHaveBeenCalledTimes(1);
  });

  mockSettings = { ...mockSettings, energyUnit: 'kj' };
  view.rerender(createElement(WidgetSync));
  await waitFor(() =>
    expect(mockNutritionSnapshot.mock.calls.at(-1)?.[0].calorieTarget).toContain(
      'common.energyUnit.kj'
    )
  );
  expect(mockCameraSnapshot).toHaveBeenCalledTimes(1);
  expect(mockLogFoodSnapshot).toHaveBeenCalledTimes(1);

  mockSettings = { ...mockSettings, intuitiveEatingMode: true };
  view.rerender(createElement(WidgetSync));
  await waitFor(() => expect(mockNutritionSnapshot.mock.calls.at(-1)?.[0].calories).toBe('—'));
  expect(mockCameraSnapshot).toHaveBeenCalledTimes(1);
  expect(mockLogFoodSnapshot).toHaveBeenCalledTimes(1);
});
