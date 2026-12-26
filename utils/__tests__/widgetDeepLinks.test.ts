import { redirectSystemPath } from '../../app/+native-intent';
import { isOnboardingCompleted } from '../onboardingService';

jest.mock('../onboardingService', () => ({ isOnboardingCompleted: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  (isOnboardingCompleted as jest.Mock).mockResolvedValue(true);
});

it.each([true, false])(
  'routes nutrition for initial=%s through the protected app layout',
  async (initial) => {
    await expect(
      redirectSystemPath({ path: 'com.werules.logger://?action=open-nutrition', initial })
    ).resolves.toBe('/app/nutrition/food');
  }
);

it.each([true, false])(
  'routes the cycle widget for initial=%s to the cycle screen, whose own lock gates it',
  async (initial) => {
    await expect(
      redirectSystemPath({ path: 'com.werules.logger://?action=open-cycle', initial })
    ).resolves.toBe('/app/cycle');
  }
);

it.each([true, false])(
  'routes the activity heatmap widget for initial=%s to Home',
  async (initial) => {
    await expect(
      redirectSystemPath({ path: 'com.werules.logger://?action=open-home', initial })
    ).resolves.toBe('/app');
  }
);

it.each([true, false])(
  'routes the camera widget for initial=%s to its own screen, never to the raw link',
  async (initial) => {
    await expect(
      redirectSystemPath({ path: 'com.werules.logger://?action=open-camera', initial })
    ).resolves.toBe('/app/camera');
  }
);

it.each(['open-nutrition', 'open-camera', 'open-cycle', 'open-home'])(
  'keeps %s inert before onboarding completes',
  async (action) => {
    (isOnboardingCompleted as jest.Mock).mockResolvedValue(false);
    await expect(
      redirectSystemPath({ path: `/?action=${action}`, initial: true })
    ).resolves.toBeNull();
  }
);

it('leaves an ordinary app route intact', async () => {
  const path = '/app/progress';
  await expect(redirectSystemPath({ path, initial: true })).resolves.toBe(path);
  expect(isOnboardingCompleted).not.toHaveBeenCalled();
});
