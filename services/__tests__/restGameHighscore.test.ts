import { REST_GAME_HIGHSCORE } from '@/constants/misc';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn() },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

type Service = typeof import('@/services/restGameHighscore');

let service: Service;
let storage: {
  getItem: jest.Mock<Promise<string | null>, [string]>;
  setItem: jest.Mock<Promise<void>, [string, string]>;
};
let handleError: jest.Mock;
let saved: string | null;

beforeEach(() => {
  jest.resetModules();
  storage = require('@react-native-async-storage/async-storage').default;
  handleError = require('@/utils/handleError').handleError;
  service = require('@/services/restGameHighscore');

  saved = null;
  storage.getItem.mockImplementation(async () => saved);
  storage.setItem.mockImplementation(async (_key, value) => {
    saved = value;
  });
});

describe('rest game high score', () => {
  it('is unknown until the stored value has been read', () => {
    expect(service.getRestGameHighscore()).toBeNull();
    expect(storage.getItem).not.toHaveBeenCalled();
  });

  it('reads the stored value and tells subscribers', async () => {
    saved = '7';
    const listener = jest.fn();
    service.subscribeRestGameHighscore(listener);

    await service.loadRestGameHighscore();

    expect(storage.getItem).toHaveBeenCalledWith(REST_GAME_HIGHSCORE);
    expect(service.getRestGameHighscore()).toBe(7);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['nothing stored', null],
    ['an empty string', ''],
    ['text', 'abc'],
    ['a negative number', '-3'],
    ['a fraction', '2.5'],
  ])('reads %s as no score', async (_label, raw) => {
    saved = raw;

    await service.loadRestGameHighscore();

    expect(service.getRestGameHighscore()).toBe(0);
  });

  it('stores a streak only when it beats the best', async () => {
    saved = '5';

    await service.recordRestGameStreak(3);
    await service.recordRestGameStreak(5);
    expect(storage.setItem).not.toHaveBeenCalled();

    await service.recordRestGameStreak(6);
    expect(storage.setItem).toHaveBeenCalledWith(REST_GAME_HIGHSCORE, '6');
    expect(service.getRestGameHighscore()).toBe(6);
  });

  it('notifies subscribers when a new best is stored and stops after unsubscribing', async () => {
    const listener = jest.fn();
    const unsubscribe = service.subscribeRestGameHighscore(listener);

    await service.recordRestGameStreak(2);
    expect(listener).toHaveBeenCalled();

    listener.mockClear();
    unsubscribe();
    await service.recordRestGameStreak(4);
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps the highest streak when records overlap', async () => {
    await Promise.all([
      service.recordRestGameStreak(4),
      service.recordRestGameStreak(9),
      service.recordRestGameStreak(6),
    ]);

    expect(saved).toBe('9');
    expect(service.getRestGameHighscore()).toBe(9);
  });

  it('keeps the previous best when the write fails', async () => {
    saved = '5';
    storage.setItem.mockRejectedValueOnce(new Error('disk full'));

    await service.recordRestGameStreak(8);

    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'restGameHighscore', {
      showSnackbar: false,
    });
    expect(service.getRestGameHighscore()).toBe(5);
  });

  it('stays unknown and writes nothing when the stored value cannot be read', async () => {
    storage.getItem.mockRejectedValueOnce(new Error('unreadable'));

    await service.recordRestGameStreak(8);

    expect(service.getRestGameHighscore()).toBeNull();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(handleError).toHaveBeenCalledTimes(1);
  });
});
