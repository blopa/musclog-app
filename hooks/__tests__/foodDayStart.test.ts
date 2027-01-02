import { act, renderHook } from '@testing-library/react';

import { ActivityHeatmapRepository } from '@/database/repositories/ActivityHeatmapRepository';
import { useActivityHeatmapDays } from '@/hooks/useActivityHeatmapDays';
import { useCircadianBurn } from '@/hooks/useCircadianBurn';
import { useDietQuality } from '@/hooks/useDietQuality';
import { useTableQuery } from '@/hooks/useTableQuery';
import { circadianBurnedSinceKcal, MINUTES_PER_DAY } from '@/utils/circadianBurn';
import { setDayStartMinutes } from '@/utils/dayStart';

jest.mock('expo-router', () => ({ useIsFocused: () => true }));
jest.mock('@/database/repositories/ActivityHeatmapRepository', () => ({
  ActivityHeatmapRepository: {
    observeDays: jest.fn(() => ({ subscribe: () => ({ unsubscribe: () => {} }) })),
  },
}));
jest.mock('@/database/services/DietQualityService', () => ({ DietQualityService: {} }));
jest.mock('@/hooks/useTableQuery', () => ({
  useTableQuery: jest.fn(() => ({ data: null, isLoading: false })),
}));

const TDEE = 2400;
const SIX = 6 * 60;
const END = new Date(2026, 2, 17);

describe('changing when the food day starts', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 2, 17, 8, 0, 0, 0));
    jest.clearAllMocks();
  });

  afterEach(() => {
    act(() => setDayStartMinutes(0));
    jest.useRealTimers();
  });

  it('counts burned energy from the day start', () => {
    const { result } = renderHook(() => useCircadianBurn(TDEE));

    act(() => setDayStartMinutes(SIX));

    expect(result.current.burned).toBeCloseTo(circadianBurnedSinceKcal(TDEE, 8 * 60, SIX), 6);
    expect(result.current.dayProgress).toBeCloseTo((2 * 60) / MINUTES_PER_DAY, 6);
  });

  it('reads the heatmap again with the new day start', () => {
    renderHook(() => useActivityHeatmapDays('nutrition', END, 4));

    act(() => setDayStartMinutes(SIX));

    expect(ActivityHeatmapRepository.observeDays).toHaveBeenLastCalledWith(
      'nutrition',
      expect.any(Date),
      END,
      SIX
    );
  });

  it('reloads diet quality under a new key', () => {
    renderHook(() => useDietQuality());
    const before = jest.mocked(useTableQuery).mock.lastCall?.[0].key;

    act(() => setDayStartMinutes(SIX));

    expect(jest.mocked(useTableQuery).mock.lastCall?.[0].key).not.toBe(before);
  });
});
