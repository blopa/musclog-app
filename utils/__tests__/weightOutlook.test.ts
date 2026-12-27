import { getNutritionDayCoverage } from '@/database/nutritionDayCoverage';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { loadWeightOutlook } from '@/services/weightOutlook';
import { MS_PER_SOLAR_DAY, utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { nutritionRules } from '@/utils/rules/nutrition';
import * as trendWeight from '@/utils/trendWeight';
import { averagePointsByDay } from '@/utils/trendWeight';
import type { WeightGoal } from '@/database/models/User';
import type { WeightPoint } from '@/utils/trendWeight';
import {
  findSuddenWeightChange,
  foodLeavesChangeUnexplained,
  forecastGoalWeight,
  type SuddenWeightChange,
} from '@/utils/weightOutlook';

jest.mock('@/database/nutritionDayCoverage', () => ({
  getNutritionDayCoverage: jest.fn(),
}));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn() },
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getDailyNutrients: jest.fn() },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getMetricsHistory: jest.fn(), getLatest: jest.fn() },
}));

const DAY = MS_PER_SOLAR_DAY;
const TODAY = 20000 * DAY;
const { weightNote, weightForecast, underweightBmi } = nutritionRules;

function weighIn(dayOffset: number, kg: number): WeightPoint {
  return { date: TODAY + dayOffset * DAY, value: kg };
}

const dailyOf = (points: WeightPoint[]) => averagePointsByDay(points, { skipNonPositive: true });

const suddenChangeFor = (points: WeightPoint[], todayKey: number, goal: WeightGoal) =>
  findSuddenWeightChange(dailyOf(points), todayKey, goal);

const forecastFor = ({
  weighInsKg,
  ...rest
}: {
  weighInsKg: WeightPoint[];
  todayKey: number;
  targetKg: number;
  heightCm: number | null;
}) => forecastGoalWeight({ dailyWeightsKg: dailyOf(weighInsKg), ...rest });

describe('findSuddenWeightChange', () => {
  it('returns null when the latest weigh-in is not from today', () => {
    const points = [weighIn(-2, 80), weighIn(-1, 81.5)];

    expect(suddenChangeFor(points, TODAY, 'lose')).toBeNull();
  });

  it('returns null with only one weigh-in', () => {
    expect(suddenChangeFor([weighIn(0, 81.5)], TODAY, 'lose')).toBeNull();
  });

  it('returns null when the gap to the previous weigh-in is over maxGapDays', () => {
    const points = [weighIn(-(weightNote.maxGapDays + 1), 80), weighIn(0, 81.5)];

    expect(suddenChangeFor(points, TODAY, 'lose')).toBeNull();
  });

  it('still reports a change when the gap is exactly maxGapDays', () => {
    const points = [weighIn(-weightNote.maxGapDays, 80), weighIn(0, 81.5)];

    expect(suddenChangeFor(points, TODAY, 'lose')?.changeKg).toBeCloseTo(1.5);
  });

  it('returns null when the change is under minChangeKg', () => {
    const points = [weighIn(-1, 80), weighIn(0, 80 + weightNote.minChangeKg - 0.1)];

    expect(suddenChangeFor(points, TODAY, 'lose')).toBeNull();
  });

  it('returns null when the change is over maxChangeShare of the previous weight', () => {
    const points = [weighIn(-1, 80), weighIn(0, 82.5)];

    expect(suddenChangeFor(points, TODAY, 'lose')).toBeNull();
  });

  it('returns a change within maxChangeShare of the previous weight', () => {
    const points = [weighIn(-1, 80), weighIn(0, 82)];

    expect(suddenChangeFor(points, TODAY, 'lose')).toEqual({
      changeKg: 2,
      sinceDayKey: TODAY - DAY,
      dayKeys: [TODAY - DAY],
    });
  });

  it('returns null for a drop when the goal is to lose', () => {
    const points = [weighIn(-1, 80), weighIn(0, 78.5)];

    expect(suddenChangeFor(points, TODAY, 'lose')).toBeNull();
  });

  it('returns null for a rise when the goal is to gain', () => {
    const points = [weighIn(-1, 80), weighIn(0, 81.5)];

    expect(suddenChangeFor(points, TODAY, 'gain')).toBeNull();
  });

  it('reports a rise when the goal is to lose', () => {
    const points = [weighIn(-1, 80), weighIn(0, 81.5)];

    expect(suddenChangeFor(points, TODAY, 'lose')).toEqual({
      changeKg: 1.5,
      sinceDayKey: TODAY - DAY,
      dayKeys: [TODAY - DAY],
    });
  });

  it('reports a drop when the goal is to gain', () => {
    const points = [weighIn(-1, 80), weighIn(0, 78.5)];

    expect(suddenChangeFor(points, TODAY, 'gain')).toEqual({
      changeKg: -1.5,
      sinceDayKey: TODAY - DAY,
      dayKeys: [TODAY - DAY],
    });
  });

  it('reports a rise and a drop when maintaining', () => {
    const rise = suddenChangeFor([weighIn(-1, 80), weighIn(0, 81.5)], TODAY, 'maintain');
    const drop = suddenChangeFor([weighIn(-1, 80), weighIn(0, 78.5)], TODAY, 'maintain');

    expect(rise?.changeKg).toBeCloseTo(1.5);
    expect(drop?.changeKg).toBeCloseTo(-1.5);
  });

  it('lists every day of the gap from the previous weigh-in up to yesterday', () => {
    const points = [weighIn(-3, 80), weighIn(0, 81.5)];

    const change = suddenChangeFor(points, TODAY, 'lose') as SuddenWeightChange;

    expect(change.sinceDayKey).toBe(TODAY - 3 * DAY);
    expect(change.dayKeys).toEqual([TODAY - 3 * DAY, TODAY - 2 * DAY, TODAY - DAY]);
  });
});

describe('foodLeavesChangeUnexplained', () => {
  const maintenanceKcal = 2000;
  const rise: SuddenWeightChange = {
    changeKg: 1.5,
    sinceDayKey: TODAY - DAY,
    dayKeys: [TODAY - DAY],
  };

  it('is true when eating near maintenance cannot explain a rise', () => {
    expect(foodLeavesChangeUnexplained(rise, [maintenanceKcal], maintenanceKcal)).toBe(true);
  });

  it('is false when the food surplus explains more than half of the change', () => {
    expect(foodLeavesChangeUnexplained(rise, [10000], maintenanceKcal)).toBe(false);
  });

  it('is false when any day in the gap has no food logged', () => {
    const twoDays: SuddenWeightChange = {
      changeKg: 1.5,
      sinceDayKey: TODAY - 2 * DAY,
      dayKeys: [TODAY - 2 * DAY, TODAY - DAY],
    };

    expect(foodLeavesChangeUnexplained(twoDays, [maintenanceKcal, null], maintenanceKcal)).toBe(
      false
    );
    expect(
      foodLeavesChangeUnexplained(twoDays, [maintenanceKcal, maintenanceKcal], maintenanceKcal)
    ).toBe(true);
  });
});

describe('forecastGoalWeight', () => {
  const linearSeries = (
    slopeKgPerDay: number,
    kgToday: number,
    offsets: number[] = [-21, -14, -7, 0]
  ): WeightPoint[] => offsets.map((offset) => weighIn(offset, kgToday + slopeKgPerDay * offset));

  it('projects the day a linear loss reaches the goal', () => {
    const forecast = forecastFor({
      weighInsKg: linearSeries(-0.25, 80),
      todayKey: TODAY,
      targetKg: 75,
      heightCm: 180,
    });

    expect(forecast).toEqual({
      status: 'onPace',
      targetKg: 75,
      dayKey: TODAY + 20 * DAY,
    });
  });

  it('reports notMoving when the weight is flat', () => {
    const flat = [-21, -14, -7, 0].map((offset) => weighIn(offset, 80));

    expect(forecastFor({ weighInsKg: flat, todayKey: TODAY, targetKg: 75, heightCm: 180 })).toEqual(
      { status: 'notMoving', targetKg: 75 }
    );
  });

  it('reports notMoving when the weight is heading away from the goal', () => {
    const rising = [-21, -14, -7, 0].map((offset) => weighIn(offset, 80 + 0.25 * offset));

    expect(
      forecastFor({ weighInsKg: rising, todayKey: TODAY, targetKg: 75, heightCm: 180 })
    ).toEqual({ status: 'notMoving', targetKg: 75 });
  });

  it('reports reached when the trend is within the tolerance of the goal', () => {
    expect(
      forecastFor({
        weighInsKg: linearSeries(-0.25, 80),
        todayKey: TODAY,
        targetKg: 80 + weightForecast.reachedToleranceKg - 0.1,
        heightCm: 180,
      })
    ).toEqual({ status: 'reached', targetKg: 80 + weightForecast.reachedToleranceKg - 0.1 });
  });

  it('returns null with fewer than minWeighIns weigh-ins', () => {
    const three = [-14, -7, 0].map((offset) => weighIn(offset, 80 - 0.25 * offset));

    expect(
      forecastFor({ weighInsKg: three, todayKey: TODAY, targetKg: 75, heightCm: 180 })
    ).toBeNull();
  });

  it('returns null when the weigh-ins span less than minSpanDays', () => {
    const short = [-6, -4, -2, 0].map((offset) => weighIn(offset, 80 - 0.25 * offset));

    expect(
      forecastFor({ weighInsKg: short, todayKey: TODAY, targetKg: 75, heightCm: 180 })
    ).toBeNull();
  });

  it('keeps a forecast when the latest weigh-in is within maxWeighInAgeDays', () => {
    expect(
      forecastFor({
        weighInsKg: linearSeries(-0.25, 80, [-28, -21, -14, -7]),
        todayKey: TODAY,
        targetKg: 75,
        heightCm: 180,
      })?.status
    ).toBe('onPace');
  });

  it('returns null when the latest weigh-in is older than maxWeighInAgeDays', () => {
    expect(
      forecastFor({
        weighInsKg: linearSeries(-0.25, 80, [-28, -24, -18, -12]),
        todayKey: TODAY,
        targetKg: 75,
        heightCm: 180,
      })
    ).toBeNull();
  });

  it('returns null when the projection is beyond maxHorizonDays', () => {
    const slow = [-21, -14, -7, 0].map((offset) => weighIn(offset, 80 - 0.02 * offset));

    expect(
      forecastFor({ weighInsKg: slow, todayKey: TODAY, targetKg: 40, heightCm: null })
    ).toBeNull();
  });

  it('returns null for a target of zero or less', () => {
    const series = linearSeries(-0.25, 80);

    expect(
      forecastFor({ weighInsKg: series, todayKey: TODAY, targetKg: 0, heightCm: 180 })
    ).toBeNull();
    expect(
      forecastFor({ weighInsKg: series, todayKey: TODAY, targetKg: -5, heightCm: 180 })
    ).toBeNull();
  });

  it('returns null when the target is under the underweight BMI for the height', () => {
    const series = linearSeries(-0.25, 80);
    const heightM = 1.8;
    const underweightTarget = underweightBmi * heightM * heightM - 1;

    expect(
      forecastFor({
        weighInsKg: series,
        todayKey: TODAY,
        targetKg: underweightTarget,
        heightCm: 180,
      })
    ).toBeNull();
  });

  it('takes pre-averaged daily points', () => {
    const dailyWeightsKg = linearSeries(-0.25, 80);

    expect(
      findSuddenWeightChange(dailyOf([weighIn(-1, 80), weighIn(0, 81.5)]), TODAY, 'lose')
    ).toEqual({
      changeKg: 1.5,
      sinceDayKey: TODAY - DAY,
      dayKeys: [TODAY - DAY],
    });
    expect(
      forecastGoalWeight({ dailyWeightsKg, todayKey: TODAY, targetKg: 75, heightCm: 180 })
    ).toEqual({
      status: 'onPace',
      targetKg: 75,
      dayKey: TODAY + 20 * DAY,
    });
  });
});

describe('loadWeightOutlook', () => {
  const fixedNow = new Date(2026, 5, 15, 12, 0, 0);
  const todayKey = utcDayKeyFromLocalDate(fixedNow);

  const metricRow = (offset: number, kg: number) => ({
    date: todayKey + offset * DAY,
    timezone: '+00:00',
    getDecrypted: jest.fn().mockResolvedValue({ value: kg, unit: 'kg' }),
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(fixedNow);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('checks nutrition day coverage with a bounded range covering the gap days and skips forecast when disabled', async () => {
    jest
      .mocked(UserMetricService.getMetricsHistory)
      .mockResolvedValue([metricRow(-2, 80), metricRow(0, 81.5)] as never);
    jest
      .mocked(NutritionGoalService.getCurrent)
      .mockResolvedValue({ eatingPhase: 'cut', targetWeight: 75 } as never);
    jest.mocked(getNutritionDayCoverage).mockResolvedValue({
      effectiveDayKeys: new Set([todayKey - DAY]),
      fastedDaysEnabled: true,
      effectiveDayCount: 1,
    });
    jest.mocked(NutritionService.getDailyNutrients).mockImplementation(
      async (date: Date) =>
        ({
          calories: utcDayKeyFromLocalDate(date) === todayKey - 2 * DAY ? 2000 : 0,
        }) as never
    );

    const outlook = await loadWeightOutlook({
      maintenanceKcal: 2000,
      userGoal: 'lose',
      includeForecast: false,
      heightCm: 180,
    });

    expect(outlook).toEqual({
      jump: { changeKg: 1.5, sinceDayKey: todayKey - 2 * DAY },
      forecast: null,
    });
    expect(UserMetricService.getLatest).not.toHaveBeenCalled();
    expect(getNutritionDayCoverage).toHaveBeenCalledTimes(1);

    const [records, options] = jest.mocked(getNutritionDayCoverage).mock.calls[0];
    expect(records).toEqual([]);
    expect(options?.includeAllFastedDays).toBeUndefined();
    expect(options?.range?.matches(todayKey - 2 * DAY, '+00:00')).toBe(true);
    expect(options?.range?.matches(todayKey - DAY, '+00:00')).toBe(true);
    expect(options?.range?.matches(todayKey - 3 * DAY, '+00:00')).toBe(false);
    expect(options?.range?.matches(todayKey, '+00:00')).toBe(false);
  });

  it('averages weigh-ins once when computing both jump and forecast and uses request heightCm', async () => {
    const averageSpy = jest.spyOn(trendWeight, 'averagePointsByDay');
    jest
      .mocked(UserMetricService.getMetricsHistory)
      .mockResolvedValue([
        metricRow(-21, 85),
        metricRow(-14, 83),
        metricRow(-7, 81.25),
        metricRow(-1, 80),
        metricRow(0, 81.5),
      ] as never);
    jest
      .mocked(NutritionGoalService.getCurrent)
      .mockResolvedValue({ eatingPhase: 'cut', targetWeight: 75 } as never);
    jest.mocked(getNutritionDayCoverage).mockResolvedValue({
      effectiveDayKeys: new Set(),
      fastedDaysEnabled: false,
      effectiveDayCount: 0,
    });
    jest.mocked(NutritionService.getDailyNutrients).mockResolvedValue({ calories: 2000 } as never);

    const outlook = await loadWeightOutlook({
      maintenanceKcal: 2000,
      userGoal: 'lose',
      includeForecast: true,
      heightCm: 180,
    });

    expect(averageSpy).toHaveBeenCalledTimes(1);
    expect(UserMetricService.getLatest).not.toHaveBeenCalled();
    expect(outlook.jump).toEqual({ changeKg: 1.5, sinceDayKey: todayKey - DAY });
    expect(outlook.forecast).not.toBeNull();

    const underweightTarget = underweightBmi * 1.8 * 1.8 - 1;
    jest
      .mocked(NutritionGoalService.getCurrent)
      .mockResolvedValue({ eatingPhase: 'cut', targetWeight: underweightTarget } as never);

    const blockedOutlook = await loadWeightOutlook({
      maintenanceKcal: 2000,
      userGoal: 'lose',
      includeForecast: true,
      heightCm: 180,
    });

    expect(blockedOutlook.forecast).toBeNull();
  });
});
