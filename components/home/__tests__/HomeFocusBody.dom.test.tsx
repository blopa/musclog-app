/**
 * @jest-environment jsdom
 */

import { render } from '@testing-library/react';
import { type ReactNode } from 'react';

import HomeScreen from '@/app/app/(tabs)/index';
import type { TrackingFocus } from '@/constants/trackingFocus';

let mockTrackingFocus: TrackingFocus = 'both';
const mockUseHomeShell = jest.fn((_focus: TrackingFocus) => ({
  widgetCameraLaunch: false,
  showConfetti: false,
  header: <div data-testid="shell-header" />,
  modals: <div data-testid="shell-modals" />,
  bodyProps: {},
}));

jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ trackingFocus: mockTrackingFocus }),
}));
jest.mock('@/components/home/useHomeShell', () => ({
  useHomeShell: (focus: TrackingFocus) => mockUseHomeShell(focus),
}));
jest.mock('@/components/MasterLayout', () => ({
  MasterLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/whatsNew/WhatsNewAutoPrompt', () => ({
  WhatsNewAutoPrompt: () => null,
}));
jest.mock('@/components/ConfettiOverlay', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/home/BothHome', () => ({
  BothHome: () => <div data-testid="home-body-both" />,
}));
jest.mock('@/components/home/WorkoutsHome', () => ({
  WorkoutsHome: () => <div data-testid="home-body-workout" />,
}));
jest.mock('@/components/home/NutritionHome', () => ({
  NutritionHome: () => <div data-testid="home-body-nutrition" />,
}));

describe('HomeScreen focus dispatch', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    ['both', 'home-body-both'],
    ['workout', 'home-body-workout'],
    ['nutrition', 'home-body-nutrition'],
  ] as const)('renders the %s body inside the shared shell', (focus, testId) => {
    mockTrackingFocus = focus;

    const { getByTestId, queryByTestId } = render(<HomeScreen />);

    expect(mockUseHomeShell).toHaveBeenCalledWith(focus);
    expect(getByTestId('shell-header')).toBeTruthy();
    expect(getByTestId('shell-modals')).toBeTruthy();
    expect(getByTestId(testId)).toBeTruthy();

    for (const other of ['home-body-both', 'home-body-workout', 'home-body-nutrition']) {
      if (other !== testId) {
        expect(queryByTestId(other)).toBeNull();
      }
    }
  });
});
