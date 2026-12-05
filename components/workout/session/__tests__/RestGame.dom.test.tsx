import { render, screen } from '@testing-library/react';

import { RestGame } from '../RestGame';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useIsCramped', () => ({ useIsCramped: () => false }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ restTimerHaptics: false }) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { accent: { primary: '#000' }, text: { primary: '#000' } } }),
}));
jest.mock('@/components/LoggyPose', () => ({ LoggyPose: () => null }));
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
jest.mock('react-native-worklets', () => ({ scheduleOnRN: jest.fn() }));
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: { View: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
    useSharedValue: (value: unknown) => ({ value }),
    useAnimatedStyle: () => ({}),
    useFrameCallback: jest.fn(),
  };
});
jest.mock('react-native-gesture-handler', () => ({
  Gesture: { Tap: () => ({ onBegin: () => ({}) }) },
  GestureDetector: ({ children }: { children: React.ReactNode }) => children,
}));

test('offers a labelled game and timing hint', () => {
  render(<RestGame />);
  expect(screen.getByRole('button', { name: 'trainingFlow.restGame.hint' })).toBeTruthy();
  expect(screen.getByText('trainingFlow.restGame.hint')).toBeTruthy();
});
