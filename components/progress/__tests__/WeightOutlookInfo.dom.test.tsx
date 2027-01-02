import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WeightOutlookInfo } from '@/components/progress/WeightOutlookInfo';
import { useEmpiricalTDEE } from '@/hooks/useEmpiricalTDEE';
import { useFoodDay } from '@/hooks/useFoodDay';
import { useSettings } from '@/hooks/useSettings';
import { useUser } from '@/hooks/useUser';
import { useUserMetrics } from '@/hooks/useUserMetrics';
import * as useWeightOutlookModule from '@/hooks/useWeightOutlook';
import { loadWeightOutlook, type WeightOutlook } from '@/services/weightOutlook';

const mockTheme = () => require('@/theme').THEMES['kinetic-scope'];

let mockLatestFocusCallback: (() => void) | null = null;
const triggerFocus = () => {
  act(() => {
    mockLatestFocusCallback?.();
  });
};

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => {
    mockLatestFocusCallback = callback;
    require('react').useEffect(() => callback(), [callback]);
  },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => mockTheme() }));
jest.mock('@/hooks/useEmpiricalTDEE', () => ({ useEmpiricalTDEE: jest.fn() }));
jest.mock('@/hooks/useUser', () => ({ useUser: jest.fn() }));
jest.mock('@/hooks/useUserMetrics', () => ({ useUserMetrics: jest.fn() }));
jest.mock('@/hooks/useFoodDay', () => ({ useFoodDay: jest.fn() }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));
jest.mock('@/services/weightOutlook', () => ({
  NO_WEIGHT_OUTLOOK: { jump: null, forecast: null },
  loadWeightOutlook: jest.fn(),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: (value: number) => String(value) }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}));
jest.mock('@/utils/calendarDate', () => ({
  formatUtcNormalizedDayIntl: () => 'Dec 24',
  formatUtcNormalizedDayWithYearIntl: () => 'Dec 24, 2026',
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ children, visible }: { children: ReactNode; visible: boolean }) =>
    visible ? children : null,
}));

const mockOutlook = (outlook: Partial<WeightOutlook>) =>
  jest
    .spyOn(useWeightOutlookModule, 'useWeightOutlook')
    .mockReturnValue({ jump: null, forecast: null, ...outlook });

const notMoving = { status: 'notMoving', targetKg: 75 } as const;

describe('WeightOutlookInfo', () => {
  beforeEach(() => {
    jest
      .mocked(useSettings)
      .mockReturnValue({ units: 'metric', showWeightPrediction: true } as never);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('draws no button when there is nothing to say', () => {
    const spy = mockOutlook({});
    render(<WeightOutlookInfo showForecast />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(spy).toHaveBeenCalledWith({ showForecast: true });
  });

  it('keeps the note closed until the button is pressed', () => {
    mockOutlook({ forecast: notMoving });
    render(<WeightOutlookInfo showForecast />);

    expect(screen.queryByText('progress.weightOutlook.notMoving')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'common.a11y.moreInfo' }));

    expect(screen.getByText('progress.weightOutlook.notMoving')).toBeTruthy();
  });

  it('leaves the forecast out where it is not asked for', () => {
    const spy = mockOutlook({ forecast: notMoving });
    render(<WeightOutlookInfo />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(spy).toHaveBeenCalledWith({ showForecast: false });
  });
});

describe('useWeightOutlook', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLatestFocusCallback = null;
    jest.mocked(useEmpiricalTDEE).mockReturnValue({ tdee: 2200, isLoading: false } as never);
    jest
      .mocked(useUser)
      .mockReturnValue({ user: { weightGoal: 'lose' }, isLoading: false } as never);
    jest
      .mocked(useUserMetrics)
      .mockReturnValue({ metrics: { weight: 80, height: 180 }, isLoading: false } as never);
    jest
      .mocked(useSettings)
      .mockReturnValue({ units: 'metric', showWeightPrediction: true } as never);
    jest.mocked(useFoodDay).mockReturnValue({
      todayMs: 1700000000000,
      dayStartMinutes: 0,
      key: '1700000000000:0',
    });
  });

  it('does not double-load on initial mount focus and reloads only on subsequent focus', async () => {
    jest.mocked(loadWeightOutlook).mockResolvedValue({ jump: null, forecast: null });

    renderHook(() => useWeightOutlookModule.useWeightOutlook({ showForecast: true }));

    await waitFor(() => expect(loadWeightOutlook).toHaveBeenCalledTimes(1));

    triggerFocus();

    await waitFor(() => expect(loadWeightOutlook).toHaveBeenCalledTimes(2));
  });

  it('skips forecast when showForecast is false and passes imperial heightCm when enabled', async () => {
    jest.mocked(loadWeightOutlook).mockResolvedValue({ jump: null, forecast: null });

    const { rerender } = renderHook(
      ({ showForecast }: { showForecast: boolean }) =>
        useWeightOutlookModule.useWeightOutlook({ showForecast }),
      { initialProps: { showForecast: false } }
    );

    await waitFor(() => expect(loadWeightOutlook).toHaveBeenCalledTimes(1));
    expect(loadWeightOutlook).toHaveBeenCalledWith({
      maintenanceKcal: 2200,
      userGoal: 'lose',
      includeForecast: false,
      heightCm: null,
    });

    jest
      .mocked(useSettings)
      .mockReturnValue({ units: 'imperial', showWeightPrediction: true } as never);
    jest
      .mocked(useUserMetrics)
      .mockReturnValue({ metrics: { weight: 176, height: 70 }, isLoading: false } as never);

    rerender({ showForecast: true });

    await waitFor(() => expect(loadWeightOutlook).toHaveBeenCalledTimes(2));
    const lastCall = jest.mocked(loadWeightOutlook).mock.calls[1][0];
    expect(lastCall.includeForecast).toBe(true);
    expect(lastCall.heightCm).toBeCloseTo(177.8, 1);
  });

  it('waits until dependencies finish loading before querying', async () => {
    jest.mocked(useUserMetrics).mockReturnValue({ metrics: null, isLoading: true } as never);
    jest.mocked(loadWeightOutlook).mockResolvedValue({ jump: null, forecast: null });

    const { rerender } = renderHook(() =>
      useWeightOutlookModule.useWeightOutlook({ showForecast: true })
    );

    expect(loadWeightOutlook).not.toHaveBeenCalled();

    jest
      .mocked(useUserMetrics)
      .mockReturnValue({ metrics: { weight: 80, height: 180 }, isLoading: false } as never);
    rerender();

    await waitFor(() => expect(loadWeightOutlook).toHaveBeenCalledTimes(1));
    expect(loadWeightOutlook).toHaveBeenCalledWith(
      expect.objectContaining({ includeForecast: true, heightCm: 180 })
    );
  });

  it('keeps the info button visible without flickering while reloading on focus', async () => {
    let resolveReload!: (value: WeightOutlook) => void;
    const reloadPromise = new Promise<WeightOutlook>((resolve) => {
      resolveReload = resolve;
    });

    jest
      .mocked(loadWeightOutlook)
      .mockResolvedValueOnce({
        jump: { changeKg: 1.5, sinceDayKey: 1700000000000 },
        forecast: null,
      })
      .mockReturnValueOnce(reloadPromise);

    render(<WeightOutlookInfo />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'common.a11y.moreInfo' })).toBeTruthy();
    });

    triggerFocus();

    expect(loadWeightOutlook).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'common.a11y.moreInfo' })).toBeTruthy();

    await act(async () => {
      resolveReload({ jump: null, forecast: null });
      await reloadPromise;
    });

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'common.a11y.moreInfo' })).toBeNull();
    });
  });
});
