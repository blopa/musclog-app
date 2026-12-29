import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import { DietQualityService } from '@/database/services/DietQualityService';
import { SettingsService } from '@/database/services/SettingsService';
import { TrainingBalanceService } from '@/database/services/TrainingBalanceService';
import { BALANCE_SCORE_TABLES, BALANCE_SCORE_LOCK_AREAS } from '@/utils/balanceScores';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { nutritionRules } from '@/utils/rules/nutrition';
import { trainingRules } from '@/utils/rules/training';
import {
  BALANCE_WIDGET_DEBOUNCE_MS,
  loadBalanceWidgetEntries,
  subscribeToBalanceChanges,
} from '@/widgets/balanceWidgetData';

jest.mock('@/database/database-instance', () => ({
  database: { withChangesForTables: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));
jest.mock('@/database/services/TrainingBalanceService', () => ({
  TrainingBalanceService: { load: jest.fn() },
}));
jest.mock('@/database/services/DietQualityService', () => ({
  DietQualityService: { loadComparison: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const NOW = new Date(2026, 11, 20, 14, 30);
const LAST_SESSION = NOW.getTime() - 3 * MS_PER_SOLAR_DAY;

const defaults = () =>
  new Map<unknown, unknown>([
    [SETTINGS.showTrainingBalance, true],
    [SETTINGS.showDietBalance, true],
    [SETTINGS.trackingFocus, 'both'],
    [SETTINGS.intuitiveEatingMode, false],
    [SETTINGS.appLockScopes, []],
  ]);

let settings: Map<unknown, unknown>;

const scoredTraining = () => ({
  summary: { status: 'scored', score: 70, band: 'solid' },
  excludedGroups: [],
  lastSessionAt: LAST_SESSION,
});

const scoredDiet = () => ({
  current: { status: 'scored', score: 80, band: 'strong', loggedDayCount: 4 },
  previous: { status: 'insufficient_days' },
  trend: null,
});

beforeEach(() => {
  jest.clearAllMocks();
  settings = defaults();
  (SettingsService.get as jest.Mock).mockImplementation(async (setting: unknown) =>
    settings.get(setting)
  );
  (TrainingBalanceService.load as jest.Mock).mockResolvedValue(scoredTraining());
  (DietQualityService.loadComparison as jest.Mock).mockResolvedValue(scoredDiet());
});

describe('loadBalanceWidgetEntries', () => {
  it('returns training then diet when both are shown and unlocked', async () => {
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['training', 'diet']);
    expect(entries[0].reading).toEqual({
      kind: 'score',
      score: 70,
      bandKey: 'trainingBalance.bands.solid',
    });
    expect(entries[1].reading).toEqual({
      kind: 'score',
      score: 80,
      bandKey: 'dietBalance.bands.strong',
    });
  });

  it('calls neither loader when both scores are switched off', async () => {
    settings.set(SETTINGS.showTrainingBalance, false);
    settings.set(SETTINGS.showDietBalance, false);
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries).toEqual([]);
    expect(TrainingBalanceService.load).not.toHaveBeenCalled();
    expect(DietQualityService.loadComparison).not.toHaveBeenCalled();
  });

  it('skips only the diet score when its setting is off', async () => {
    settings.set(SETTINGS.showDietBalance, false);
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['training']);
    expect(DietQualityService.loadComparison).not.toHaveBeenCalled();
  });

  it('skips only the training score when its setting is off', async () => {
    settings.set(SETTINGS.showTrainingBalance, false);
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['diet']);
    expect(TrainingBalanceService.load).not.toHaveBeenCalled();
  });

  it('hides diet only under intuitive eating', async () => {
    settings.set(SETTINGS.intuitiveEatingMode, true);
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['training']);
    expect(DietQualityService.loadComparison).not.toHaveBeenCalled();
  });

  it('leaves training out under the nutrition focus when it has no data', async () => {
    settings.set(SETTINGS.trackingFocus, 'nutrition');
    (TrainingBalanceService.load as jest.Mock).mockResolvedValue({
      summary: { status: 'easing' },
      excludedGroups: [],
      lastSessionAt: LAST_SESSION,
    });
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['diet']);
  });

  it('includes training under the nutrition focus when it has data', async () => {
    settings.set(SETTINGS.trackingFocus, 'nutrition');
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['training', 'diet']);
  });

  it('leaves diet out under the workout focus when nothing was logged', async () => {
    settings.set(SETTINGS.trackingFocus, 'workout');
    (DietQualityService.loadComparison as jest.Mock).mockResolvedValue({
      current: { status: 'insufficient_days', score: null, loggedDayCount: 0 },
      previous: { status: 'insufficient_days' },
      trend: null,
    });
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['training']);
  });

  it('includes diet under the workout focus when food was logged', async () => {
    settings.set(SETTINGS.trackingFocus, 'workout');
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['training', 'diet']);
  });

  it('reads the workout and progress locks for training', () => {
    expect(BALANCE_SCORE_LOCK_AREAS.training).toEqual(['workout', 'progress']);
    expect(BALANCE_SCORE_LOCK_AREAS.diet).toEqual(['nutrition', 'progress']);
  });

  it.each([
    ['workout', ['diet']],
    ['nutrition', ['training']],
  ] as const)('the %s lock loads only the other score', async (scope, sources) => {
    settings.set(SETTINGS.appLockScopes, [scope]);
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(sources);
    if (scope === 'workout') {
      expect(TrainingBalanceService.load).not.toHaveBeenCalled();
      expect(DietQualityService.loadComparison).toHaveBeenCalledTimes(1);
    } else {
      expect(DietQualityService.loadComparison).not.toHaveBeenCalled();
      expect(TrainingBalanceService.load).toHaveBeenCalledTimes(1);
    }
  });

  it.each(['progress', 'app'] as const)(
    'the %s lock shows nothing and calls neither service',
    async (scope) => {
      settings.set(SETTINGS.appLockScopes, [scope]);
      const entries = await loadBalanceWidgetEntries(NOW);

      expect(entries).toEqual([]);
      expect(TrainingBalanceService.load).not.toHaveBeenCalled();
      expect(DietQualityService.loadComparison).not.toHaveBeenCalled();
    }
  );

  it('the whole-app lock covers both scores even when only one is locked by area', async () => {
    settings.set(SETTINGS.appLockScopes, ['app', 'workout']);
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries).toEqual([]);
    expect(TrainingBalanceService.load).not.toHaveBeenCalled();
  });

  it('the cycle lock blocks nothing', async () => {
    settings.set(SETTINGS.appLockScopes, ['cycle']);
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['training', 'diet']);
  });

  it('turns hidden training into no entry', async () => {
    (TrainingBalanceService.load as jest.Mock).mockResolvedValue({
      summary: { status: 'hidden' },
      excludedGroups: [],
      lastSessionAt: null,
    });
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['diet']);
  });

  it.each([
    ['building', 'widgets.balance.takingShape'],
    ['activity', 'widgets.balance.cardioOnly'],
  ])('turns %s training into a note entry', async (status, noteKey) => {
    (TrainingBalanceService.load as jest.Mock).mockResolvedValue({
      summary: { status, sessions: 1, trainedWeeks: 1, activity: null, groups: [] },
      excludedGroups: [],
      lastSessionAt: LAST_SESSION,
    });
    const [training] = await loadBalanceWidgetEntries(NOW);

    expect(training.reading).toEqual({ kind: 'note', noteKey });
  });

  it('dates a training score from its last session', async () => {
    const [training] = await loadBalanceWidgetEntries(NOW);

    expect(training.expiresAt).toBe(
      LAST_SESSION + trainingRules.trainingBalance.recentDays * MS_PER_SOLAR_DAY
    );
  });

  it('dates an easing-back training note from now, whatever the last session', async () => {
    const expectedExpiry =
      NOW.getTime() + trainingRules.trainingBalance.recentDays * MS_PER_SOLAR_DAY;

    for (const lastSessionAt of [LAST_SESSION, null, NOW.getTime() - 900 * MS_PER_SOLAR_DAY]) {
      (TrainingBalanceService.load as jest.Mock).mockResolvedValue({
        summary: { status: 'easing' },
        excludedGroups: [],
        lastSessionAt,
      });
      const [training] = await loadBalanceWidgetEntries(NOW);

      expect(training.reading).toEqual({ kind: 'note', noteKey: 'widgets.balance.easingBack' });
      expect(training.expiresAt).toBe(expectedExpiry);
    }
  });

  it('dates a training score from now when it has never trained', async () => {
    (TrainingBalanceService.load as jest.Mock).mockResolvedValue({
      summary: { status: 'building', sessions: 0, trainedWeeks: 0, activity: null, groups: [] },
      excludedGroups: [],
      lastSessionAt: null,
    });
    const [training] = await loadBalanceWidgetEntries(NOW);

    expect(training.expiresAt).toBe(
      NOW.getTime() + trainingRules.trainingBalance.recentDays * MS_PER_SOLAR_DAY
    );
  });

  it('expires a diet score at local midnight after its window', async () => {
    const [, diet] = await loadBalanceWidgetEntries(NOW);
    const { windowDays, minEligibleDays } = nutritionRules.dietQuality;
    const days = windowDays - minEligibleDays + 1;

    expect(diet.expiresAt).toBe(
      new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + days).getTime()
    );
  });

  it('keeps the other row and reports the failed one without a snackbar', async () => {
    const failure = new Error('training failed');
    (TrainingBalanceService.load as jest.Mock).mockRejectedValue(failure);
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['diet']);
    expect(handleError).toHaveBeenCalledWith(failure, 'widgets.balance.training', {
      showSnackbar: false,
    });
  });

  it('reports a failed diet loader without dropping training', async () => {
    const failure = new Error('diet failed');
    (DietQualityService.loadComparison as jest.Mock).mockRejectedValue(failure);
    const entries = await loadBalanceWidgetEntries(NOW);

    expect(entries.map((entry) => entry.source)).toEqual(['training']);
    expect(handleError).toHaveBeenCalledWith(failure, 'widgets.balance.diet', {
      showSnackbar: false,
    });
  });
});

describe('subscribeToBalanceChanges', () => {
  let emit: () => void;
  let unsubscribe: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    unsubscribe = jest.fn();
    (database.withChangesForTables as jest.Mock).mockImplementation(() => ({
      subscribe: (listener: () => void) => {
        emit = listener;

        return { unsubscribe };
      },
    }));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('subscribes to both score tables and settings, each once', () => {
    subscribeToBalanceChanges(jest.fn());
    const [tables] = (database.withChangesForTables as jest.Mock).mock.calls[0];

    expect(tables).toEqual(expect.arrayContaining(['settings']));
    for (const table of [...BALANCE_SCORE_TABLES.training, ...BALANCE_SCORE_TABLES.diet]) {
      expect(tables).toContain(table);
    }
    expect(new Set(tables).size).toBe(tables.length);
  });

  it('calls the listener once for a burst of changes inside the debounce window', () => {
    const listener = jest.fn();
    subscribeToBalanceChanges(listener);

    emit();
    jest.advanceTimersByTime(100);
    emit();
    jest.advanceTimersByTime(200);
    emit();
    jest.advanceTimersByTime(BALANCE_WIDGET_DEBOUNCE_MS - 1);

    expect(listener).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('cancels a pending call when unsubscribed', () => {
    const listener = jest.fn();
    const stop = subscribeToBalanceChanges(listener);

    emit();
    stop();
    jest.advanceTimersByTime(BALANCE_WIDGET_DEBOUNCE_MS);

    expect(listener).not.toHaveBeenCalled();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
