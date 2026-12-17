import * as Notifications from 'expo-notifications';

import { SETTINGS } from '@/constants/settingDefinitions';
import {
  REST_TIMER_NOTIFICATION_ID,
  WORK_TIMER_NOTIFICATION_ID,
} from '@/constants/notificationActions';
import { SettingsService } from '@/database/services/SettingsService';
import { NotificationService } from '@/services/NotificationService';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '@/utils/notificationPolicy';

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
jest.mock('@/database/models/WorkoutLog', () => ({ __esModule: true, default: class {} }));

jest.mock('@/database/repositories/WorkoutPlanRepository', () => ({
  WorkoutPlanRepository: { getResolvedSchedules: jest.fn() },
}));

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { WEEKLY: 'weekly', DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  AndroidImportance: { HIGH: 4, DEFAULT: 3, LOW: 2 },
  AndroidNotificationVisibility: { PRIVATE: 0, PUBLIC: 1 },
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  setNotificationCategoryAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  dismissNotificationAsync: jest.fn(),
}));

jest.mock('react-native', () => ({
  AppState: { currentState: 'active', addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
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

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getNotifications: jest.fn(),
    getNotificationsRestTimer: jest.fn(),
    getNotificationsWorkoutReminders: jest.fn(),
    getNotificationsMenstrualCycle: jest.fn(),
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

const mockSettingsService = SettingsService as jest.Mocked<typeof SettingsService>;
const mockNotifications = Notifications as jest.Mocked<typeof Notifications>;

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

async function flush() {
  for (let i = 0; i < 5; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

function installSettings(notificationsRead: Promise<boolean>) {
  mockSettingsService.getNotificationsRestTimer.mockResolvedValue(true);
  mockSettingsService.getNotifications.mockReturnValue(notificationsRead);
  mockSettingsService.getNotificationPreferences.mockResolvedValue({
    ...DEFAULT_NOTIFICATION_PREFERENCES,
  });
  mockSettingsService.get.mockImplementation(async (setting: unknown) => {
    if (setting === SETTINGS.restAlertSound) {
      return 'on';
    }
    if (setting === SETTINGS.restHeadsUpSeconds) {
      return 0;
    }
    return undefined;
  });
}

function scheduledIdentifiers(): string[] {
  return mockNotifications.scheduleNotificationAsync.mock.calls.map(
    ([request]) => (request as { identifier: string }).identifier
  );
}

describe('NotificationService timer schedules that are stopped while settings are read', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNotifications.scheduleNotificationAsync.mockResolvedValue('scheduled-id');
    mockNotifications.cancelScheduledNotificationAsync.mockResolvedValue(undefined);
  });

  describe('rest timer', () => {
    it('does not schedule when stopped while the settings read is pending', async () => {
      const read = deferred<boolean>();
      installSettings(read.promise);

      const scheduling = NotificationService.scheduleRestTimerNotification(30);
      await NotificationService.cancelRestTimerNotification();
      read.resolve(true);
      await flush();
      await scheduling;

      expect(mockNotifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('schedules and then cancels the alert when stopped after it was scheduled', async () => {
      installSettings(Promise.resolve(true));

      await NotificationService.scheduleRestTimerNotification(30);
      expect(scheduledIdentifiers()).toContain(REST_TIMER_NOTIFICATION_ID);

      await NotificationService.cancelRestTimerNotification();
      expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
        REST_TIMER_NOTIFICATION_ID
      );
    });

    it('lets only the newer request schedule when an older read is released after a restart', async () => {
      const oldRead = deferred<boolean>();
      const newRead = deferred<boolean>();
      mockSettingsService.getNotificationsRestTimer.mockResolvedValue(true);
      mockSettingsService.getNotifications
        .mockReturnValueOnce(oldRead.promise)
        .mockReturnValueOnce(newRead.promise);
      mockSettingsService.getNotificationPreferences.mockResolvedValue({
        ...DEFAULT_NOTIFICATION_PREFERENCES,
      });
      mockSettingsService.get.mockImplementation(async (setting: unknown) =>
        setting === SETTINGS.restAlertSound ? 'on' : 0
      );

      const oldScheduling = NotificationService.scheduleRestTimerNotification(30);
      await NotificationService.cancelRestTimerNotification();
      const newScheduling = NotificationService.scheduleRestTimerNotification(60);

      newRead.resolve(true);
      await flush();
      await newScheduling;

      oldRead.resolve(true);
      await flush();
      await oldScheduling;

      const restCalls = mockNotifications.scheduleNotificationAsync.mock.calls.filter(
        ([request]) => (request as { identifier: string }).identifier === REST_TIMER_NOTIFICATION_ID
      );
      expect(restCalls).toHaveLength(1);
      expect(restCalls[0][0]).toEqual(
        expect.objectContaining({
          trigger: expect.objectContaining({ seconds: 60 }),
        })
      );
    });
  });

  describe('work timer', () => {
    it('does not schedule when stopped while the settings read is pending', async () => {
      const read = deferred<boolean>();
      installSettings(read.promise);

      const scheduling = NotificationService.scheduleWorkTimerNotification(30);
      await NotificationService.cancelWorkTimerNotification();
      read.resolve(true);
      await flush();
      await scheduling;

      expect(scheduledIdentifiers()).not.toContain(WORK_TIMER_NOTIFICATION_ID);
    });

    it('schedules and then cancels the alert when stopped after it was scheduled', async () => {
      installSettings(Promise.resolve(true));

      await NotificationService.scheduleWorkTimerNotification(30);
      expect(scheduledIdentifiers()).toContain(WORK_TIMER_NOTIFICATION_ID);

      await NotificationService.cancelWorkTimerNotification();
      expect(mockNotifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
        WORK_TIMER_NOTIFICATION_ID
      );
    });

    it('lets only the newer request schedule when an older read is released after a restart', async () => {
      const oldRead = deferred<boolean>();
      const newRead = deferred<boolean>();
      mockSettingsService.getNotificationsRestTimer.mockResolvedValue(true);
      mockSettingsService.getNotifications
        .mockReturnValueOnce(oldRead.promise)
        .mockReturnValueOnce(newRead.promise);
      mockSettingsService.get.mockResolvedValue('on');

      const oldScheduling = NotificationService.scheduleWorkTimerNotification(30);
      await NotificationService.cancelWorkTimerNotification();
      const newScheduling = NotificationService.scheduleWorkTimerNotification(90);

      newRead.resolve(true);
      await flush();
      await newScheduling;

      oldRead.resolve(true);
      await flush();
      await oldScheduling;

      const workCalls = mockNotifications.scheduleNotificationAsync.mock.calls.filter(
        ([request]) => (request as { identifier: string }).identifier === WORK_TIMER_NOTIFICATION_ID
      );
      expect(workCalls).toHaveLength(1);
      expect(workCalls[0][0]).toEqual(
        expect.objectContaining({
          trigger: expect.objectContaining({ seconds: 90 }),
        })
      );
    });
  });
});
