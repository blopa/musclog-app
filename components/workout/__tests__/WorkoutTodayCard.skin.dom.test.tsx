import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WorkoutTodayCard } from '@/components/workout/WorkoutTodayCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String }),
}));
jest.mock('@/hooks/useActiveGym', () => ({ useActiveGym: () => ({ gym: null }) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, []),
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getActiveWorkout: async () => null },
}));
jest.mock('@/database/repositories/WorkoutTodayRepository', () => ({
  WorkoutTodayRepository: { upcoming: async () => [] },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: async () => 'suggest' },
}));
jest.mock('platework/src/components/Button', () => {
  const { Pressable, Text } = require('react-native');
  return {
    Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
      <Pressable accessibilityRole="button" onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
jest.mock('platework/src/components/TextButton', () => ({ TextButton: () => null }));
jest.mock('platework/src/components/ListRow', () => ({ ListRow: () => null }));
jest.mock('lucide-react-native', () => ({
  CheckCircle2: () => null,
  Dumbbell: () => null,
  Play: () => null,
  Plus: () => null,
  TrendingUp: () => null,
  Warehouse: () => null,
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode }) =>
      require('react').createElement(tag, props, children);
  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
  };
});

describe('WorkoutTodayCard skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)(
    'keeps the rest day action on %s',
    async (name) => {
      const theme = THEMES[name];
      jest.mocked(useTheme).mockReturnValue(theme);
      const onStartEmpty = jest.fn();
      const { container } = render(<WorkoutTodayCard onStartEmpty={onStartEmpty} />);
      fireEvent.click(
        await screen.findByRole('button', { name: 'freeTraining.startFreeTraining' })
      );
      expect(onStartEmpty).toHaveBeenCalledTimes(1);
      expect(screen.getByText('trainingFlow.restDay')).toBeTruthy();
      if (name === 'kinetic-retro') {
        expect((screen.getByTestId('workout-today') as HTMLElement).style.paddingRight).toBe(
          `${theme.skin.plateOffset.lg}px`
        );
        expect(container.querySelector('svg')).not.toBeNull();
      } else {
        expect(container.querySelector('svg')).toBeNull();
        expect((screen.getByTestId('workout-today') as HTMLElement).style.paddingRight).toBe('');
      }
    }
  );
});
