import { act, render, screen } from '@testing-library/react';

import { recordRestGameStreak } from '@/services/restGameHighscore';
import { trainingRules } from '@/utils/rules/training';

import { RestGame } from '../RestGame';

let mockHandedness: 'left' | 'right' | 'both' | undefined;
let mockHighscore: number | null = null;
let mockFrame: (() => void) | null = null;
let mockTap: (() => void) | null = null;

jest.mock('@/hooks/useRestGameHighscore', () => ({
  useRestGameHighscore: () => mockHighscore,
}));
jest.mock('@/services/restGameHighscore', () => ({
  recordRestGameStreak: jest.fn(),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ restTimerHaptics: false }) }));
jest.mock('@/hooks/useUser', () => ({
  useUser: () => ({ user: mockHandedness ? { handedness: mockHandedness } : null }),
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { accent: { primary: '#000' }, text: { primary: '#000' } } }),
}));
jest.mock('@/components/LoggyPose', () => ({ LoggyPose: () => <div data-testid="loggy" /> }));
jest.mock('@/components/loggy/animated/loggyPoses', () => ({
  LOGGY_POSES: {
    benching: {
      animation: {
        loopMs: 2800,
        layers: { barbell: { frames: Array.from({ length: 18 }, (_, i) => ({ at: i / 20 })) } },
      },
    },
  },
}));
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args),
}));
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: { View: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
    useSharedValue: (value: unknown) => {
      const [shared] = React.useState(() => ({
        value,
        set(next: unknown) {
          this.value = next;
        },
      }));

      return shared;
    },
    useAnimatedStyle: () => ({}),
    useFrameCallback: (callback: () => void) => {
      mockFrame = callback;
    },
  };
});
jest.mock('react-native-gesture-handler', () => ({
  Gesture: {
    Tap: () => ({
      onBegin: (handler: () => void) => {
        mockTap = handler;

        return {};
      },
    }),
  },
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockHighscore = null;
  mockFrame = null;
  mockTap = null;
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('offers a labelled game and timing hint', () => {
  render(<RestGame />);
  expect(screen.getByRole('button', { name: 'trainingFlow.restGame.hint' })).toBeTruthy();
  expect(screen.getByText('trainingFlow.restGame.hint')).toBeTruthy();
});

test.each([
  ['left', 'row-reverse'],
  ['right', 'row'],
  ['both', 'row'],
  [undefined, 'row'],
] as const)('positions the timing target for %s handedness', (handedness, direction) => {
  mockHandedness = handedness;
  render(<RestGame />);
  const row = screen.getByTestId('loggy').parentElement;
  expect(row?.style.flexDirection).toBe(direction);
});

test('shows the high score once it is known', () => {
  mockHighscore = 7;
  render(<RestGame />);
  expect(screen.getByText('trainingFlow.restGame.highscore')).toBeTruthy();
});

test('leaves the high score out until it has been read', () => {
  render(<RestGame />);
  expect(screen.queryByText('trainingFlow.restGame.highscore')).toBeNull();
});

test('records a perfect tap as the streak of the game', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  let now = 1_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  render(<RestGame />);
  act(() => mockFrame?.());

  now += trainingRules.restGame.qteMinMs;
  act(() => mockTap?.());

  expect(recordRestGameStreak).toHaveBeenCalledWith(1);
});

test('does not record a missed tap', () => {
  jest.spyOn(Math, 'random').mockReturnValue(0);
  let now = 1_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  render(<RestGame />);
  act(() => mockFrame?.());

  now += trainingRules.restGame.qteMinMs + 60_000;
  act(() => mockTap?.());

  expect(recordRestGameStreak).not.toHaveBeenCalled();
});
