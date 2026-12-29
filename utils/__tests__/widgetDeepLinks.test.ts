import { WIDGET_ACTIONS, WIDGET_URL_SCHEME, widgetActionUrl } from '@/constants/widgetDeepLinks';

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

it.each([true, false])(
  'routes the log food widget for initial=%s to the food diary with the add sheet asked for',
  async (initial) => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1767225600000);
    try {
      await expect(
        redirectSystemPath({ path: 'com.werules.logger://?action=open-add-food', initial })
      ).resolves.toBe('/app/nutrition/food?open=addFood&openKey=1767225600000');
    } finally {
      now.mockRestore();
    }
  }
);

it('asks for the add sheet with a new key on every tap', async () => {
  const now = jest.spyOn(Date, 'now');
  try {
    now.mockReturnValueOnce(1000);
    const first = await redirectSystemPath({
      path: 'com.werules.logger://?action=open-add-food',
      initial: false,
    });
    now.mockReturnValueOnce(2000);
    const second = await redirectSystemPath({
      path: 'com.werules.logger://?action=open-add-food',
      initial: false,
    });
    expect(first).not.toBe(second);
  } finally {
    now.mockRestore();
  }
});

it.each([
  'open-nutrition',
  'open-camera',
  'open-cycle',
  'open-home',
  'open-add-food',
  'open-progress',
])('keeps %s inert before onboarding completes', async (action) => {
  (isOnboardingCompleted as jest.Mock).mockResolvedValue(false);
  await expect(
    redirectSystemPath({ path: `/?action=${action}`, initial: true })
  ).resolves.toBeNull();
});

it('leaves an ordinary app route intact', async () => {
  const path = '/app/progress';
  await expect(redirectSystemPath({ path, initial: true })).resolves.toBe(path);
  expect(isOnboardingCompleted).not.toHaveBeenCalled();
});

it.each(['open-unknown', '', 'toString'])(
  'ignores invalid deep link action %j and returns the path unchanged',
  async (action) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const path = `${WIDGET_URL_SCHEME}://?action=${action}`;
    try {
      await expect(redirectSystemPath({ path, initial: true })).resolves.toBe(path);
      expect(isOnboardingCompleted).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  }
);

it('routes every registered widget action from constants/widgetDeepLinks', async () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(1767225600000);
  try {
    const routes = await Promise.all(
      Object.values(WIDGET_ACTIONS).map((action) =>
        redirectSystemPath({ path: widgetActionUrl(action), initial: false })
      )
    );
    expect(routes).toEqual([
      '/app/nutrition/food',
      '/app/nutrition/food',
      '/app/camera',
      '/app/cycle',
      '/app',
      '/app/nutrition/food?open=addFood&openKey=1767225600000',
      '/app/progress',
    ]);
  } finally {
    now.mockRestore();
  }
});
