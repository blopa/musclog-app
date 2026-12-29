import { fireEvent, render, screen } from '@testing-library/react';
import { Dumbbell, Utensils } from 'lucide-react-native';

import { ActivityHeatmapStrip } from '@/components/charts/ActivityHeatmapStrip';
import { ChartTooltipProvider } from '@/context/ChartTooltipContext';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';
import { WorkoutFoodEmptyState } from '@/components/WorkoutFoodEmptyState';

jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: () => null,
  useLoggyVisible: () => false,
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));

const theme = resolveTheme('kinetic-scope', { isPlated: true });

it('keeps every compact heatmap day actionable and reports the selected day', () => {
  jest.mocked(useTheme).mockReturnValue(theme);
  render(
    <ChartTooltipProvider>
      <ActivityHeatmapStrip
        dayCount={30}
        endDate={new Date(2026, 11, 17, 12)}
        title="Last 30 days"
        rows={[
          {
            key: 'workouts',
            label: 'Workouts',
            icon: Dumbbell,
            days: [],
            describeValue: () => 'No workouts',
          },
          {
            key: 'nutrition',
            label: 'Nutrition',
            icon: Utensils,
            days: [{ date: '2026-12-17', value: 3 }],
            describeValue: (n) => `${n} meals`,
          },
        ]}
      />
    </ChartTooltipProvider>
  );

  expect(screen.getAllByRole('button')).toHaveLength(60);
  expect(screen.getByRole('heading', { name: 'Last 30 days' })).toBeTruthy();
  const day = screen.getByRole('button', { name: /Dec 17: 3 meals/ });
  fireEvent.click(day);
  expect(screen.getByRole('heading', { name: /Dec 17: 3 meals/ })).toBeTruthy();
});

it.each(['food', 'workout'] as const)('keeps the %s empty-state action wired', (type) => {
  jest.mocked(useTheme).mockReturnValue(theme);
  const onPress = jest.fn();
  render(<WorkoutFoodEmptyState type={type} onButtonPress={onPress} />);

  expect(screen.getByText(`emptyStates.${type}.title`)).toBeTruthy();
  const button = screen.getByRole('button', { name: `emptyStates.${type}.button` });
  fireEvent.click(button);
  expect(onPress).toHaveBeenCalledTimes(1);
});
