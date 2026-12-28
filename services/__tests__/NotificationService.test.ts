import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { database } from '@/database';
import { CycleRepository, readCycleConfig } from '@/database/repositories/CycleRepository';
import { CycleDayLogService } from '@/database/services/CycleDayLogService';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { SETTINGS, type SettingDefinition } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { CycleNotificationService } from '@/services/CycleNotificationService';
import { NotificationService } from '@/services/NotificationService';
import { NutritionNotificationService } from '@/services/NutritionNotificationService';
import { DEFAULT_CYCLE_REMINDERS } from '@/utils/cycle/cycleReminders';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@/utils/notificationPolicy';
import { resolveWorkoutSchedules } from '@/utils/workoutScheduleOwnership';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn(),
    eq: jest.fn((value) => value),
    notEq: jest.fn((value) => value),
    oneOf: jest.fn((values) => values),
    or: jest.fn(),
    between: jest.fn(),
    gte: jest.fn(),
  },
}));

jest.mock('@/database/models/MenstrualCycle', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/NutritionCheckin', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/WorkoutTemplate', () => ({ __esModule: true, default: class {} }));

// The three-table read and the ownership rule now live in the repository — this suite covers what
// NotificationService does with the ANSWER. Mocked rather than imported for real because the
// repository reaches `database-instance`, which builds the real schema; `@nozbe/watermelondb` is
// stubbed down to `Q` here, so that module graph cannot load.
jest.mock('@/database/repositories/WorkoutPlanRepository', () => ({
  WorkoutPlanRepository: { getResolvedSchedules: jest.fn() },
}));

jest.mock('@/services/nutritionOverviewBody', () => ({
  nutritionOverviewBody: jest.fn().mockResolvedValue('overview'),
}));

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { WEEKLY: 'weekly', DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

jest.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    select: jest.fn((choices) => choices.ios ?? choices.default),
  },
}));

jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn().mockResolvedValue(null) },
}));

jest.mock('@/database', () => ({
  database: { get: jest.fn() },
}));

jest.mock('@/database/dbReady', () => ({ waitForDbReady: jest.fn().mockResolvedValue(undefined) }));

jest.mock('@/database/services/CycleDayLogService', () => ({
  CycleDayLogService: { patch: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('@/database/models/WorkoutLog', () => ({ __esModule: true, default: class {} }));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getNotifications: jest.fn(),
    get: jest.fn(),
    getNotificationPreferences: jest.fn(),
  },
}));

jest.mock('@/database/repositories/CycleRepository', () => ({
  CycleRepository: { cycles: jest.fn(), periods: jest.fn(), contexts: jest.fn() },
  readPeriods: jest.fn(async (records: unknown[]) => records),
  readContexts: jest.fn(async (records: unknown[]) => records),
  readCycleConfig: jest.fn(async () => ({ fallbackCycleLength: 28, fallbackPeriodDuration: 5 })),
}));

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: jest.fn((key: string) => key) },
}));

jest.mock('@/theme', () => ({
  darkTheme: { colors: { status: { error: '#f00' } } },
}));

const mockDatabase = database as jest.Mocked<typeof database>;
const mockGetResolvedSchedules = WorkoutPlanRepository.getResolvedSchedules as jest.Mock;
const mockSettingsService = SettingsService as jest.Mocked<typeof SettingsService>;
const mockNotifications = Notifications as jest.Mocked<typeof Notifications>;

function overrideSettingRead(setting: SettingDefinition<unknown>, read: () => Promise<unknown>) {
  const current = (mockSettingsService.get as jest.Mock).getMockImplementation();
  (mockSettingsService.get as jest.Mock).mockImplementation(async (requested: unknown) =>
    requested === setting ? read() : current?.(requested)
  );
}

function installTables(tables: Record<string, any[]>) {
  mockDatabase.get.mockImplementation(
    (table: string) =>
      ({
        query: jest.fn().mockReturnValue({
          fetch: jest.fn().mockResolvedValue(tables[table] ?? []),
          fetchCount: jest.fn().mockResolvedValue((tables[table] ?? []).length),
        }),
      }) as any
  );
}

function installResolvedSchedules(
  plans: any[],
  memberships: any[],
  standaloneSchedules: any[]
): void {
  mockGetResolvedSchedules.mockResolvedValue(
    resolveWorkoutSchedules(plans, memberships, standaloneSchedules)
  );
}

describe('NotificationService.scheduleWorkoutReminders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(new Date(2026, 9, 14, 10, 0, 0));
    mockSettingsService.getNotificationPreferences.mockResolvedValue(
      DEFAULT_NOTIFICATION_PREFERENCES
    );
    mockSettingsService.getNotifications.mockResolvedValue(true);
    mockSettingsService.get.mockImplementation(
      settingsGetMock({ notificationsWorkoutReminders: true })
    );
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      {
        identifier: 'old-workout',
        content: { data: { type: 'workout-reminder' } },
      },
      {
        identifier: 'keep-me',
        content: { data: { type: 'nutrition-overview' } },
      },
    ] as any);
    mockNotifications.scheduleNotificationAsync.mockResolvedValue('scheduled');
  });

  it('uses plan ownership, deduplicates plan reminders, and preserves standalone-only reminders', async () => {
    installResolvedSchedules(
      [
        { id: 'p1', cycleType: 'weekly' },
        { id: 'p2', cycleType: 'weekly' },
        { id: 'rotation', cycleType: 'rotating' },
      ],
      [
        { planId: 'p1', templateId: 'planned', weekDays: [0] },
        { planId: 'p2', templateId: 'planned', weekDays: [0] },
        { planId: 'rotation', templateId: 'rotating', position: 0 },
      ],
      [
        { templateId: 'planned', dayOfWeek: 'Friday', reminderTime: '17:30' },
        { templateId: 'rotating', dayOfWeek: 'Thursday', reminderTime: '18:00' },
        { templateId: 'standalone', dayOfWeek: 'Tuesday', reminderTime: '09:15' },
      ]
    );
    installTables({
      workout_templates: [
        { id: 'planned', name: 'Push', isArchived: false },
        { id: 'rotating', name: 'Rotation Day', isArchived: false },
        { id: 'standalone', name: 'Run', isArchived: false },
      ],
    });

    await NotificationService.scheduleWorkoutReminders();

    expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-workout');
    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledTimes(4);
    const calls = mockNotifications.scheduleNotificationAsync.mock.calls.map(
      ([request]) => request
    );
    expect(calls.every((request) => (request.trigger as any).type === 'date')).toBe(true);
    expect(calls.map((request) => (request.trigger as any).date)).toEqual([
      new Date(2026, 9, 19, 8, 0),
      new Date(2026, 9, 20, 9, 15),
      new Date(2026, 9, 26, 8, 0),
      new Date(2026, 9, 27, 9, 15),
    ]);
    expect(calls[0].content.data).toEqual({
      type: 'workout-reminder',
      templateId: 'planned',
      planId: 'p1',
      dayIndex: 0,
      reminderTime: '08:00',
      leadMinutes: 0,
      fromPlan: true,
    });
    expect(calls[1].content.data).toEqual({
      type: 'workout-reminder',
      templateId: 'standalone',
      planId: undefined,
      dayIndex: 1,
      reminderTime: '09:15',
      leadMinutes: 0,
      fromPlan: false,
    });
    expect(mockGetResolvedSchedules).toHaveBeenCalledTimes(1);
    expect(mockDatabase.get).toHaveBeenCalledWith('workout_templates');
    expect(mockDatabase.get).not.toHaveBeenCalledWith('schedules');
  });
});

describe('weekly review reminders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 9, 12, 7));
    Object.assign(mockSettingsService, {
      get: settingsGetMock({ notificationsWeeklyReview: true, reviewWeekday: 1 }),
    });
    mockSettingsService.getNotifications.mockResolvedValue(true);
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([]);
    installTables({ weekly_reviews: [] });
  });
  afterEach(() => jest.useRealTimers());
  it('schedules one reminder and skips resubmission for an existing identifier', async () => {
    await NutritionNotificationService.scheduleWeeklyReviewNotification();
    const request = mockNotifications.scheduleNotificationAsync.mock.calls[0][0];
    expect(request.content?.data).toMatchObject({
      type: 'weekly-review',
      reviewDay: expect.any(Number),
    });
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: request.identifier, content: request.content },
    ] as any);
    await NutritionNotificationService.scheduleWeeklyReviewNotification();
    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });
  it('does not send an immediate duplicate when this morning has passed', async () => {
    jest.setSystemTime(new Date(2026, 9, 12, 12));
    await NutritionNotificationService.scheduleWeeklyReviewNotification();
    const trigger = mockNotifications.scheduleNotificationAsync.mock.calls[0][0].trigger as any;
    expect(trigger.date.getDate()).toBe(19);
    expect(trigger.date.getHours()).toBe(8);
  });
  it('respects opt-out and cancels only weekly reminders', async () => {
    Object.assign(mockSettingsService, {
      get: settingsGetMock({ notificationsWeeklyReview: false, reviewWeekday: 1 }),
    });
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
      { identifier: 'review', content: { data: { type: 'weekly-review' } } },
      { identifier: 'other', content: { data: { type: 'rest-timer' } } },
    ] as any);
    await NutritionNotificationService.scheduleWeeklyReviewNotification();
    expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('review');
    expect(mockNotifications.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith('other');
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('cycle reminders', () => {
  const D = 24 * 60 * 60 * 1000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = (daysAgo: number) => today.getTime() - daysAgo * D;
  const period = (id: string, daysAgo: number) => ({
    id,
    cycleId: 'c1',
    startDate: start(daysAgo),
    endDate: start(daysAgo) + 4 * D,
    endKind: 'logged',
    timezone: '+00:00',
    excludedFromStats: false,
    note: '',
  });
  const repo = CycleRepository as jest.Mocked<typeof CycleRepository>;

  function arrange(periods: ReturnType<typeof period>[], style: 'discreet' | 'detailed') {
    mockSettingsService.getNotifications.mockResolvedValue(true);
    Object.assign(mockSettingsService, {
      get: settingsGetMock({
        cycleShowPredictions: true,
        cycleShowFertility: false,
        cycleNotificationStyle: style,
        notificationsMenstrualCycle: true,
      }),
    });
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([]);
    mockNotifications.scheduleNotificationAsync.mockClear();
    repo.cycles.mockReturnValue({ fetch: async () => [{ id: 'c1', isActive: true }] } as never);
    repo.periods.mockReturnValue({ fetch: async () => periods } as never);
    repo.contexts.mockReturnValue({ fetch: async () => [] } as never);
  }

  const onTrack = [period('a', 66), period('b', 38), period('c', 10)];

  it('words a reminder discreetly by default, so a lock screen never says what it is about', async () => {
    arrange(onTrack, 'discreet');
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const content = mockNotifications.scheduleNotificationAsync.mock.calls[0][0].content;
    expect(content.title).toBe('notifications.types.cycleDiscreet.title');
    expect(content.body).toBe('notifications.types.cycleDiscreet.body');
    expect(content.data).toMatchObject({ type: 'menstrual-cycle', subtype: 'period-start' });
  });

  it('uses the descriptive wording only when the person chose it', async () => {
    arrange(onTrack, 'detailed');
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const content = mockNotifications.scheduleNotificationAsync.mock.calls[0][0].content;
    expect(content.title).toBe('cycle.notifications.periodStart.title');
    expect(content.body).toBe('cycle.notifications.periodStart.bodyRange');
  });

  it('names the task but never the topic in the subtle style', async () => {
    arrange(onTrack, 'subtle' as never);
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const content = mockNotifications.scheduleNotificationAsync.mock.calls[0][0].content;
    expect(content.title).toBe('notifications.types.cycleDiscreet.title');
    expect(content.body).toBe('cycle.notifications.subtle.cycle');
  });

  it('schedules cycle reminders on their own channel', async () => {
    arrange(onTrack, 'discreet');
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const { trigger } = mockNotifications.scheduleNotificationAsync.mock.calls[0][0];
    expect(trigger).toMatchObject({ channelId: 'cycle' });
  });

  it('schedules no fertile-window reminder unless fertility estimates are on', async () => {
    arrange(onTrack, 'detailed');
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const subtypes = mockNotifications.scheduleNotificationAsync.mock.calls.map(
      (call) => (call[0].content.data as { subtype: string }).subtype
    );
    expect(subtypes).toEqual(['period-start']);
  });

  it('serializes overlapping scheduling requests so cancellation cannot leave duplicate reminders', async () => {
    arrange(onTrack, 'discreet');
    let started!: () => void;
    let release!: (value: []) => void;
    const began = new Promise<void>((resolve) => {
      started = resolve;
    });
    const pending = new Promise<[]>((resolve) => {
      release = resolve;
    });
    mockNotifications.getAllScheduledNotificationsAsync.mockImplementationOnce(() => {
      started();
      return pending;
    });
    mockNotifications.getAllScheduledNotificationsAsync.mockClear();
    const first = CycleNotificationService.scheduleMenstrualCycleNotifications();
    const second = CycleNotificationService.scheduleMenstrualCycleNotifications();
    await began;
    const readsWhileFirstPending =
      mockNotifications.getAllScheduledNotificationsAsync.mock.calls.length;
    release([]);
    await Promise.all([first, second]);
    expect(readsWhileFirstPending).toBe(1);
    expect(mockNotifications.getAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);
  });

  it('schedules nothing for a period that is overdue', async () => {
    arrange([period('a', 120), period('b', 92), period('c', 64)], 'detailed');
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('cycle reminder buttons', () => {
  const D = 24 * 60 * 60 * 1000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = (daysAgo: number) => today.getTime() - daysAgo * D;
  const period = (id: string, daysAgo: number) => ({
    id,
    cycleId: 'c1',
    startDate: start(daysAgo),
    endDate: start(daysAgo) + 4 * D,
    endKind: 'logged',
    timezone: '+00:00',
    excludedFromStats: false,
    note: '',
  });
  const repo = CycleRepository as jest.Mocked<typeof CycleRepository>;
  const config = readCycleConfig as jest.Mock;
  const onTrack = [period('a', 66), period('b', 38), period('c', 10)];
  const pill = {
    enabled: true,
    hour: 21,
    minute: 0,
    packStart: start(3),
    activeDays: 21,
    breakDays: 7,
  };

  function arrange(scheduled: unknown[] = []) {
    config.mockResolvedValue({
      fallbackCycleLength: 28,
      fallbackPeriodDuration: 5,
      reminders: { ...DEFAULT_CYCLE_REMINDERS, pill },
    });
    mockSettingsService.getNotifications.mockResolvedValue(true);
    Object.assign(mockSettingsService, {
      get: settingsGetMock({
        cycleShowPredictions: true,
        cycleShowFertility: false,
        cycleNotificationStyle: 'discreet',
        notificationsMenstrualCycle: true,
      }),
    });
    mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue(scheduled as never);
    mockNotifications.scheduleNotificationAsync.mockClear();
    mockNotifications.cancelScheduledNotificationAsync.mockClear();
    repo.cycles.mockReturnValue({ fetch: async () => [{ id: 'c1', isActive: true }] } as never);
    repo.periods.mockReturnValue({ fetch: async () => onTrack } as never);
    repo.contexts.mockReturnValue({ fetch: async () => [] } as never);
  }

  const snoozed = (subtype: string, identifier = `snooze-${subtype}`) => ({
    identifier,
    content: { data: { type: 'menstrual-cycle-snooze', subtype } },
  });

  afterEach(() => {
    config.mockImplementation(async () => ({ fallbackCycleLength: 28, fallbackPeriodDuration: 5 }));
  });

  it('gives the pill reminder Done / Later / Skip and every other reminder a Snooze', async () => {
    arrange();
    config.mockResolvedValue({
      fallbackCycleLength: 28,
      fallbackPeriodDuration: 5,
      reminders: {
        hour: 9,
        minute: 0,
        leadDays: 2,
        period: true,
        fertility: false,
        daily: true,
        endCheck: false,
        pill,
      },
    });
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const bySubtype = new Map(
      mockNotifications.scheduleNotificationAsync.mock.calls.map(([request]) => [
        (request.content.data as { subtype: string }).subtype,
        request.content.categoryIdentifier,
      ])
    );
    expect(bySubtype.get('pill')).toBe('cycle-pill');
    expect(bySubtype.get('period-start')).toBe('cycle-reminder');
    expect(bySubtype.get('daily-log')).toBe('cycle-reminder');
  });

  it('snoozes a reminder into a one-shot of its own type, keeping the wording the person chose', async () => {
    mockNotifications.scheduleNotificationAsync.mockClear();
    await CycleNotificationService.snooze(
      {
        title: 'Private',
        body: 'Routine',
        categoryIdentifier: 'cycle-pill',
        data: { type: 'menstrual-cycle', subtype: 'pill' },
      } as never,
      30
    );
    const request = mockNotifications.scheduleNotificationAsync.mock.calls[0][0];
    expect(request.content).toMatchObject({
      title: 'Private',
      body: 'Routine',
      categoryIdentifier: 'cycle-pill',
      data: { type: 'menstrual-cycle-snooze', subtype: 'pill' },
    });
    expect(request.trigger).toMatchObject({ seconds: 30 * 60 });
  });

  it('does not erase a still-valid snoozed reminder when it reschedules', async () => {
    arrange([snoozed('pill'), snoozed('period-start')]);
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const cancelled = mockNotifications.cancelScheduledNotificationAsync.mock.calls.map(
      ([id]) => id
    );
    expect(cancelled).not.toContain('snooze-pill');
    expect(cancelled).not.toContain('snooze-period-start');
  });

  it('drops a snoozed reminder a pause now silences, while retaining an enabled pill reminder', async () => {
    arrange([snoozed('pill'), snoozed('period-start'), snoozed('daily-log')]);
    config.mockResolvedValue({
      fallbackCycleLength: 28,
      fallbackPeriodDuration: 5,
      reminders: {
        hour: 9,
        minute: 0,
        leadDays: 2,
        period: true,
        fertility: false,
        daily: true,
        endCheck: false,
        pill,
        pause: { until: null },
      },
    });
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const cancelled = mockNotifications.cancelScheduledNotificationAsync.mock.calls.map(
      ([id]) => id
    );
    expect(cancelled).toEqual(expect.arrayContaining(['snooze-period-start', 'snooze-daily-log']));
    expect(cancelled).not.toContain('snooze-pill');
  });

  it('cancels OS snoozes for every reminder kind whose individual switch was disabled', async () => {
    const kinds = [
      'period-start',
      'period-due',
      'period-late',
      'fertile-window',
      'daily-log',
      'end-check',
      'pill',
      'backup',
    ];
    arrange(kinds.map((kind) => snoozed(kind)));
    config.mockResolvedValue({
      fallbackCycleLength: 28,
      fallbackPeriodDuration: 5,
      backupReminderDays: 0,
      reminders: {
        ...DEFAULT_CYCLE_REMINDERS,
        period: false,
        fertility: false,
        pill: { ...pill, enabled: false },
      },
    });
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const cancelled = mockNotifications.cancelScheduledNotificationAsync.mock.calls.map(
      ([id]) => id
    );
    expect(cancelled).toEqual(expect.arrayContaining(kinds.map((kind) => `snooze-${kind}`)));
  });

  it('retains backup snoozes while backup reminders are enabled', async () => {
    arrange([snoozed('backup')]);
    config.mockResolvedValue({
      fallbackCycleLength: 28,
      fallbackPeriodDuration: 5,
      backupReminderDays: 30,
    });
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    expect(mockNotifications.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith(
      'snooze-backup'
    );
  });

  it('drops every snoozed reminder when cycle reminders are turned off', async () => {
    arrange([snoozed('pill'), snoozed('period-start')]);
    overrideSettingRead(SETTINGS.notificationsMenstrualCycle, async () => false);
    await CycleNotificationService.scheduleMenstrualCycleNotifications();
    const cancelled = mockNotifications.cancelScheduledNotificationAsync.mock.calls.map(
      ([id]) => id
    );
    expect(cancelled).toEqual(expect.arrayContaining(['snooze-pill', 'snooze-period-start']));
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  describe('recording the pill answer', () => {
    const patch = CycleDayLogService.patch as jest.Mock;
    const apply = (existing: unknown) => {
      const update = patch.mock.calls[0][1] as (e: unknown) => Record<string, unknown>;
      return update(existing);
    };

    beforeEach(() => {
      patch.mockClear();
      mockNotifications.cancelScheduledNotificationAsync.mockClear();
      mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([] as never);
    });

    it("writes the answer on today's page and keeps what is already logged there", async () => {
      await CycleNotificationService.recordPillAnswer('taken');
      expect(patch).toHaveBeenCalledWith(today.getTime(), expect.any(Function));
      const saved = apply({
        date: today.getTime(),
        bleeding: 'light',
        symptoms: [{ key: 'cramps', severity: 2 }],
        noSymptoms: false,
        pain: 3,
        energy: null,
        note: 'tired',
        observations: { sleepHours: 7 },
      });
      expect(saved).toMatchObject({
        bleeding: 'light',
        pain: 3,
        note: 'tired',
        symptoms: [{ key: 'cramps', severity: 2 }],
        observations: { sleepHours: 7, pill: 'taken' },
      });
    });

    it('starts an empty page when nothing was logged yet, and can record a skip', async () => {
      await CycleNotificationService.recordPillAnswer('skipped');
      expect(apply(undefined)).toMatchObject({
        date: today.getTime(),
        bleeding: null,
        symptoms: [],
        note: '',
        observations: { pill: 'skipped' },
      });
    });

    it('answers a pending "Later" copy of the pill reminder, and only that one', async () => {
      mockNotifications.getAllScheduledNotificationsAsync.mockResolvedValue([
        snoozed('pill'),
        snoozed('period-start'),
      ] as never);
      await CycleNotificationService.recordPillAnswer('taken');
      const cancelled = mockNotifications.cancelScheduledNotificationAsync.mock.calls.map(
        ([id]) => id
      );
      expect(cancelled).toContain('snooze-pill');
      expect(cancelled).not.toContain('snooze-period-start');
    });
  });
});

describe('rest alert', () => {
  const settings = mockSettingsService as unknown as Record<string, jest.Mock>;

  beforeEach(() => {
    jest.clearAllMocks();
    settings.getNotifications = jest.fn().mockResolvedValue(true);
    mockSettingsService.getNotificationPreferences.mockResolvedValue(
      DEFAULT_NOTIFICATION_PREFERENCES
    );
    Object.assign(mockSettingsService, {
      get: settingsGetMock({
        restAlertSound: 'on',
        restHeadsUpSeconds: 10,
        notificationsRestTimer: true,
      }),
    });
    mockNotifications.scheduleNotificationAsync.mockResolvedValue('id');
    mockNotifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined as never);
  });

  const scheduled = () =>
    mockNotifications.scheduleNotificationAsync.mock.calls.map(([request]) => request);

  it('plays a sound by default and warns ten seconds ahead of a long rest', async () => {
    await NotificationService.scheduleRestTimerNotification(90, 'log1');
    const requests = scheduled();
    const main = requests.find((r) => r.identifier === 'rest-timer-notification')!;
    const headsUp = requests.find((r) => r.identifier === 'rest-timer-heads-up-notification')!;
    expect(main.content.sound).toBe(true);
    expect((main.trigger as { seconds: number }).seconds).toBe(90);
    expect(headsUp.content.sound).toBe(false);
    expect((headsUp.trigger as { seconds: number }).seconds).toBe(80);
  });

  it('keeps the vibration but drops the chime when the sound is off', async () => {
    Object.assign(mockSettingsService, {
      get: settingsGetMock({
        restAlertSound: 'off',
        restHeadsUpSeconds: 10,
        notificationsRestTimer: true,
      }),
    });
    await NotificationService.scheduleRestTimerNotification(90, 'log1');
    expect(scheduled().find((r) => r.identifier === 'rest-timer-notification')!.content.sound).toBe(
      false
    );
  });

  it('moves the alert to the quiet Android channel when the sound is off', async () => {
    const select = jest.mocked(Platform.select);
    select.mockImplementation(((choices: Record<string, unknown>) => choices.android) as never);
    Object.assign(mockSettingsService, {
      get: settingsGetMock({
        restAlertSound: 'off',
        restHeadsUpSeconds: 10,
        notificationsRestTimer: true,
      }),
    });
    try {
      await NotificationService.scheduleRestTimerNotification(90, 'log1');
      const main = scheduled().find((r) => r.identifier === 'rest-timer-notification')!;
      const headsUp = scheduled().find((r) => r.identifier === 'rest-timer-heads-up-notification')!;
      expect(main.trigger).toMatchObject({ channelId: 'rest-timer-quiet' });
      expect(headsUp.trigger).toMatchObject({ channelId: 'rest-timer-quiet' });
    } finally {
      select.mockImplementation(
        ((choices: Record<string, unknown>) => choices.ios ?? choices.default) as never
      );
    }
  });

  it('schedules no heads-up when it is off or the rest is too short to have a before and after', async () => {
    Object.assign(mockSettingsService, {
      get: settingsGetMock({
        restAlertSound: 'on',
        restHeadsUpSeconds: 0,
        notificationsRestTimer: true,
      }),
    });
    await NotificationService.scheduleRestTimerNotification(90, 'log1');
    expect(scheduled().some((r) => r.identifier === 'rest-timer-heads-up-notification')).toBe(
      false
    );

    mockNotifications.scheduleNotificationAsync.mockClear();
    Object.assign(mockSettingsService, {
      get: settingsGetMock({
        restAlertSound: 'on',
        restHeadsUpSeconds: 30,
        notificationsRestTimer: true,
      }),
    });
    await NotificationService.scheduleRestTimerNotification(33, 'log1');
    expect(scheduled().some((r) => r.identifier === 'rest-timer-heads-up-notification')).toBe(
      false
    );
  });

  it('cancels the heads-up together with the rest alert', async () => {
    await NotificationService.cancelRestTimerNotification();
    const cancelled = mockNotifications.cancelScheduledNotificationAsync.mock.calls.map(
      ([id]) => id
    );
    expect(cancelled).toEqual(
      expect.arrayContaining([
        'rest-timer-notification',
        'rest-timer-heads-up-notification',
        'rest-timer-repeat-notification',
      ])
    );
  });

  it('does not enqueue a rest alert when cancelled while settings are loading', async () => {
    let resolveEnabled!: (value: boolean) => void;
    overrideSettingRead(
      SETTINGS.notificationsRestTimer,
      () => new Promise<boolean>((resolve) => (resolveEnabled = resolve))
    );

    const scheduling = NotificationService.scheduleRestTimerNotification(90);
    await NotificationService.cancelRestTimerNotification();
    resolveEnabled(true);
    await scheduling;

    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('does not enqueue a replaced rest alert after its settings read completes late', async () => {
    let resolveFirst!: (value: boolean) => void;
    let restTimerReads = 0;
    overrideSettingRead(SETTINGS.notificationsRestTimer, () => {
      restTimerReads += 1;
      return restTimerReads === 1
        ? new Promise<boolean>((resolve) => (resolveFirst = resolve))
        : Promise.resolve(true);
    });

    const first = NotificationService.scheduleRestTimerNotification(90);
    await NotificationService.scheduleRestTimerNotification(120);
    resolveFirst(true);
    await first;

    expect(
      scheduled().filter((request) => request.identifier === 'rest-timer-notification')
    ).toHaveLength(1);
    expect(
      (
        scheduled().find((request) => request.identifier === 'rest-timer-notification')!
          .trigger as { seconds: number }
      ).seconds
    ).toBe(120);
  });

  it('waits for an in-flight native rest schedule before cancelling its identifiers', async () => {
    let finishScheduling!: () => void;
    let didStartScheduling!: () => void;
    const started = new Promise<void>((resolve) => (didStartScheduling = resolve));
    mockNotifications.scheduleNotificationAsync.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          finishScheduling = () => resolve('id');
          didStartScheduling();
        }) as never
    );

    const scheduling = NotificationService.scheduleRestTimerNotification(90);
    await started;
    mockNotifications.cancelScheduledNotificationAsync.mockClear();
    const cancelling = NotificationService.cancelRestTimerNotification();
    await Promise.resolve();
    expect(mockNotifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();

    finishScheduling();
    await Promise.all([scheduling, cancelling]);
    expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
      'rest-timer-notification'
    );
  });
});

describe('work timer alert', () => {
  const settings = mockSettingsService as unknown as Record<string, jest.Mock>;

  beforeEach(() => {
    jest.clearAllMocks();
    settings.getNotifications = jest.fn().mockResolvedValue(true);
    Object.assign(mockSettingsService, {
      get: settingsGetMock({ restAlertSound: 'on', notificationsRestTimer: true }),
    });
    mockNotifications.scheduleNotificationAsync.mockResolvedValue('id');
    mockNotifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined as never);
  });

  it('schedules one time-sensitive alert for when the countdown ends', async () => {
    await NotificationService.scheduleWorkTimerNotification(45);
    const request = mockNotifications.scheduleNotificationAsync.mock.calls[0][0];
    expect(request.identifier).toBe('work-timer-notification');
    expect((request.trigger as { seconds: number }).seconds).toBe(45);
    expect(request.content).toMatchObject({ interruptionLevel: 'timeSensitive' });
  });

  it('rides the rest alert switch: nothing is scheduled when those alerts are off', async () => {
    overrideSettingRead(SETTINGS.notificationsRestTimer, async () => false);
    await NotificationService.scheduleWorkTimerNotification(45);
    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('does not enqueue a work alert when cancelled while settings are loading', async () => {
    let resolveEnabled!: (value: boolean) => void;
    overrideSettingRead(
      SETTINGS.notificationsRestTimer,
      () => new Promise<boolean>((resolve) => (resolveEnabled = resolve))
    );

    const scheduling = NotificationService.scheduleWorkTimerNotification(45);
    await NotificationService.cancelWorkTimerNotification();
    resolveEnabled(true);
    await scheduling;

    expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('waits for an in-flight native work schedule before cancelling its identifier', async () => {
    let finishScheduling!: () => void;
    let didStartScheduling!: () => void;
    const started = new Promise<void>((resolve) => (didStartScheduling = resolve));
    mockNotifications.scheduleNotificationAsync.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          finishScheduling = () => resolve('id');
          didStartScheduling();
        }) as never
    );

    const scheduling = NotificationService.scheduleWorkTimerNotification(45);
    await started;
    mockNotifications.cancelScheduledNotificationAsync.mockClear();
    const cancelling = NotificationService.cancelWorkTimerNotification();
    await Promise.resolve();
    expect(mockNotifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();

    finishScheduling();
    await Promise.all([scheduling, cancelling]);
    expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
      'work-timer-notification'
    );
  });
});

describe('Android channelId on trigger', () => {
  const settings = mockSettingsService as unknown as Record<string, jest.Mock>;

  beforeEach(() => {
    jest.clearAllMocks();
    settings.getNotifications = jest.fn().mockResolvedValue(true);
    mockSettingsService.getNotificationPreferences.mockResolvedValue({
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      restTimerRepeat: true,
    });
    Object.assign(mockSettingsService, {
      get: settingsGetMock({
        restAlertSound: 'on',
        restHeadsUpSeconds: 10,
        notificationsRestTimer: true,
        notificationsActiveWorkout: true,
      }),
    });
    mockNotifications.scheduleNotificationAsync.mockResolvedValue('id');
    mockNotifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined as never);
    jest
      .mocked(Platform.select)
      .mockImplementation(
        ((choices: Record<string, unknown>) => choices.android ?? choices.default) as never
      );
  });

  afterEach(() => {
    jest
      .mocked(Platform.select)
      .mockImplementation(
        ((choices: Record<string, unknown>) => choices.ios ?? choices.default) as never
      );
  });

  it('sets channelId on trigger for immediate notifications', async () => {
    await NotificationService.scheduleNotification('Hi', 'Body', null, {}, 'workout-reminders');
    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        trigger: { channelId: 'workout-reminders' },
      })
    );

    mockNotifications.scheduleNotificationAsync.mockClear();
    await NotificationService.updateActiveWorkoutNotification('Push', '10:00');
    expect(mockNotifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        trigger: { channelId: 'workout-active' },
      })
    );
  });

  it('sets channelId on trigger for scheduled rest, work, and cycle snooze notifications', async () => {
    await NotificationService.scheduleRestTimerNotification(90, 'log1');
    const restTriggers = mockNotifications.scheduleNotificationAsync.mock.calls.map(
      ([req]) => req.trigger
    );
    expect(restTriggers).toEqual([
      expect.objectContaining({ channelId: 'rest-timer' }),
      expect.objectContaining({ channelId: 'rest-timer-quiet' }),
      expect.objectContaining({ channelId: 'rest-timer' }),
    ]);

    mockNotifications.scheduleNotificationAsync.mockClear();
    await NotificationService.scheduleWorkTimerNotification(30);
    expect(mockNotifications.scheduleNotificationAsync.mock.calls[0][0].trigger).toMatchObject({
      channelId: 'rest-timer',
    });

    mockNotifications.scheduleNotificationAsync.mockClear();
    await CycleNotificationService.snooze(
      { title: 'T', body: 'B', data: { subtype: 'period-start' } } as never,
      15
    );
    expect(mockNotifications.scheduleNotificationAsync.mock.calls[0][0].trigger).toMatchObject({
      channelId: 'cycle',
    });
  });
});
