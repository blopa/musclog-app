import { redirectSystemPath } from '../../app/+native-intent';
import { isOnboardingCompleted } from '../onboardingService';
import { setPendingOpenLink, takePendingOpenLink } from '../openLinkInbox';

jest.mock('../onboardingService', () => ({ isOnboardingCompleted: jest.fn() }));

const PAYLOAD = '{"schema":"musclog-workout-plan"}';
const link = (kind: string, base = 'https://musclog.app/open') =>
  `${base}#${kind}=${encodeURIComponent(PAYLOAD)}`;

beforeEach(() => {
  jest.clearAllMocks();
  setPendingOpenLink(null);
  (isOnboardingCompleted as jest.Mock).mockResolvedValue(true);
});

describe('open links', () => {
  it.each([true, false])(
    'routes a workout link to the workouts screen (initial=%s)',
    async (initial) => {
      await expect(redirectSystemPath({ path: link('workout'), initial })).resolves.toBe(
        '/app/workout/workouts'
      );
    }
  );

  it.each([true, false])('routes a food link to the food diary (initial=%s)', async (initial) => {
    await expect(redirectSystemPath({ path: link('food'), initial })).resolves.toBe(
      '/app/nutrition/food'
    );
  });

  it.each([
    ['https://musclog.app/open', true],
    ['com.werules.logger://open', false],
  ] as const)('routes meal plans from %s to a separate inbox', async (base, initial) => {
    const path = link('meal-plan', base);
    await expect(redirectSystemPath({ path, initial })).resolves.toBe('/app/nutrition/food');
    expect(takePendingOpenLink('food')).toBeNull();
    expect(takePendingOpenLink('meal-plan')).toEqual({ kind: 'meal-plan', payload: PAYLOAD });
  });

  it('treats the custom-scheme twin the same way', async () => {
    await expect(
      redirectSystemPath({ path: link('food', 'com.werules.logger://open'), initial: true })
    ).resolves.toBe('/app/nutrition/food');
  });

  it('keeps the payload for the screen it routed to', async () => {
    await redirectSystemPath({ path: link('workout'), initial: true });

    expect(takePendingOpenLink('food')).toBeNull();
    expect(takePendingOpenLink('workout')).toEqual({ kind: 'workout', payload: PAYLOAD });
  });

  it.each([
    'https://musclog.app/open',
    'https://musclog.app/open#cycle=%7B%7D',
    'https://musclog.app/open#workout=',
  ])('only opens the app for %s', async (path) => {
    await expect(redirectSystemPath({ path, initial: true })).resolves.toBe('/app');
    expect(takePendingOpenLink('workout')).toBeNull();
    expect(takePendingOpenLink('food')).toBeNull();
  });

  it('stays inert, and drops the payload, before onboarding completes', async () => {
    (isOnboardingCompleted as jest.Mock).mockResolvedValue(false);

    await expect(redirectSystemPath({ path: link('workout'), initial: true })).resolves.toBeNull();
    expect(takePendingOpenLink('workout')).toBeNull();
  });

  it('never lets payload text reach the widget action branch', async () => {
    const path = `https://musclog.app/open#food=${encodeURIComponent('action=open-camera')}`;

    await expect(redirectSystemPath({ path, initial: true })).resolves.toBe('/app/nutrition/food');
    expect(takePendingOpenLink('food')).toEqual({ kind: 'food', payload: 'action=open-camera' });
  });

  it.each([
    'https://musclog.app/download#workout=1',
    'https://evil.example/open#workout=1',
    '/app/progress',
  ])('leaves %s alone', async (path) => {
    await expect(redirectSystemPath({ path, initial: true })).resolves.toBe(path);
    expect(takePendingOpenLink('workout')).toBeNull();
    expect(isOnboardingCompleted).not.toHaveBeenCalled();
  });
});

describe('share links', () => {
  it.each([true, false])('routes a share link to the food diary (initial=%s)', async (initial) => {
    await expect(redirectSystemPath({ path: link('share'), initial })).resolves.toBe(
      '/app/nutrition/food'
    );
  });

  it('keeps the share payload pending for the food diary', async () => {
    await redirectSystemPath({ path: link('share'), initial: true });

    expect(takePendingOpenLink('share')).toEqual({ kind: 'share', payload: PAYLOAD });
  });
});

describe('cloud sign-in return link', () => {
  it.each([
    [false, null],
    [true, '/app'],
  ])('is left to the sign-in sheet (initial=%s)', async (initial, expected) => {
    await expect(
      redirectSystemPath({ path: 'com.werules.logger://cloud-link?code=x', initial })
    ).resolves.toBe(expected);
  });
});
