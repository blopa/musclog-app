import { markDbReady } from '@/database/dbReady';
import { markDbReadyWithDayStart } from '@/database/markDbReadyWithDayStart';
import { SettingsService } from '@/database/services/SettingsService';
import { captureBootException } from '@/utils/bootErrorReporting';
import { setDayStartMinutes } from '@/utils/foodClock';

jest.mock('@/database/dbReady', () => ({ markDbReady: jest.fn() }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { observe: jest.fn() },
}));
jest.mock('@/utils/bootErrorReporting', () => ({ captureBootException: jest.fn() }));
jest.mock('@/utils/foodClock', () => ({ setDayStartMinutes: jest.fn() }));

type Observer = { next: (minutes: number) => void; error: (error: unknown) => void };

const observers: Observer[] = [];
const unsubscribe = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  observers.length = 0;
  jest.mocked(SettingsService.observe).mockReturnValue({
    subscribe: (observer: Observer) => {
      observers.push(observer);
      return { unsubscribe };
    },
  } as never);
});

it('marks the database ready only once the day start is known, then follows changes', async () => {
  const ready = markDbReadyWithDayStart();
  await Promise.resolve();
  expect(markDbReady).not.toHaveBeenCalled();

  observers[0].next(240);
  await ready;
  expect(setDayStartMinutes).toHaveBeenLastCalledWith(240);
  expect(markDbReady).toHaveBeenCalledTimes(1);

  observers[0].next(360);
  expect(setDayStartMinutes).toHaveBeenLastCalledWith(360);
});

it('keeps one subscription', async () => {
  const first = markDbReadyWithDayStart();
  observers[0].next(0);
  await first;
  unsubscribe.mockClear();

  const second = markDbReadyWithDayStart();
  observers[1].next(0);
  await second;

  expect(unsubscribe).toHaveBeenCalledTimes(1);
});

it('still marks the database ready when the setting cannot be read', async () => {
  const ready = markDbReadyWithDayStart();
  observers[0].error(new Error('unreadable'));
  await ready;

  expect(captureBootException).toHaveBeenCalledWith(expect.any(Error), 'followDayStart');
  expect(markDbReady).toHaveBeenCalled();
});
