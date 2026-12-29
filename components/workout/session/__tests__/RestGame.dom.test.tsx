import { act, render, renderHook, screen } from '@testing-library/react';

import { recordRestGameStreak } from '@/services/restGameHighscore';
import { trainingRules } from '@/utils/rules/training';

import { LOGGY_POSES as REAL_LOGGY_POSES } from '@/components/loggy/animated/loggyPoses';

import { RestGame, useRestGameAvailable } from '../RestGame';

let mockHandedness: 'left' | 'right' | 'both' | undefined;
let mockHighscore: number | null = null;
let mockFrame: (() => void) | null = null;
let mockTap: (() => void) | null = null;
let mockSettings: Record<string, boolean> = {};
let mockReduceMotion = false;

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
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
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
        layers: {
          barbell: {
            frames: [
              0, 0.04, 0.07, 0.14, 0.22, 0.29, 0.36, 0.39, 0.42, 0.5, 0.53, 0.55, 0.6, 0.64, 0.69,
              0.74, 0.77, 0.8,
            ].map((at) => ({ at })),
          },
        },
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
    useReducedMotion: () => mockReduceMotion,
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
  mockSettings = { restTimerHaptics: false, restGame: true, showLoggy: true, animatedLoggy: true };
  mockReduceMotion = false;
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

test('the benching barbell layer has the three keyframes the game is timed on', () => {
  const frames = REAL_LOGGY_POSES.benching.animation.layers.barbell.frames;
  for (const at of [0.42, 0.5, 0.8]) {
    expect(frames.some((frame) => frame.at === at)).toBe(true);
  }
});

test.each([
  [true, {}, false, true],
  [true, { restGame: false }, false, false],
  [true, { showLoggy: false }, false, false],
  [true, { animatedLoggy: false }, false, false],
  [true, {}, true, false],
  [false, {}, false, false],
])(
  'game available when resting=%s settings=%j reduceMotion=%s',
  (resting, override, reduce, expected) => {
    mockSettings = { ...mockSettings, ...override };
    mockReduceMotion = reduce;
    const { result } = renderHook(() => useRestGameAvailable(resting));
    expect(result.current).toBe(expected);
  }
);
