import { fireEvent, render, screen } from '@testing-library/react';
import { Clock, Dumbbell, Flame, Trophy } from 'lucide-react-native';

import { DetailedItemCard } from '@/components/cards/DetailedItemCard';
import { WeeklyStreakCard } from '@/components/cards/WeeklyStreakCard';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String }),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const plated = resolveTheme('kinetic-scope', { isPlated: true });
const flat = resolveTheme('kinetic-scope', { isPlated: false });
const weekly = {
  workoutsThisWeek: 3,
  weeklyGoal: 5,
  streakDays: 8,
  bestStreakDays: 14,
  bestStreakLabel: 'Best streak',
};

it('plates the weekly streak only in Plated style and when the streak is shown', () => {
  jest.mocked(useTheme).mockReturnValue(plated);
  const { rerender } = render(<WeeklyStreakCard {...weekly} />);
  expect(screen.getByTestId('weekly-streak-readout').textContent).toContain('8');
  expect(screen.getByText('Best streak:')).toBeTruthy();

  rerender(<WeeklyStreakCard {...weekly} hideStreak />);
  expect(screen.queryByTestId('weekly-streak-readout')).toBeNull();

  jest.mocked(useTheme).mockReturnValue(flat);
  rerender(<WeeklyStreakCard {...weekly} />);
  expect(screen.queryByTestId('weekly-streak-readout')).toBeNull();
  expect(screen.getByText('Best streak:')).toBeTruthy();
});

it('keeps the workout metrics readable and the whole row as its single action', () => {
  jest.mocked(useTheme).mockReturnValue(plated);
  const onPress = jest.fn();
  render(
    <DetailedItemCard
      item={{
        name: 'Upper body',
        media: { icon: Dumbbell, color: '#ffffff' },
        itemOne: { value: '230 kcal', icon: Flame },
        itemTwo: { value: '38 min', icon: Clock },
        itemThree: { value: 2, icon: Trophy },
      }}
      description="Yesterday"
      onPress={onPress}
    />
  );
  expect(screen.getByText('Upper body')).toBeTruthy();
  expect(screen.getByText('230 kcal')).toBeTruthy();
  expect(screen.getByText('38 min')).toBeTruthy();
  expect(screen.getByText('2')).toBeTruthy();
  expect(screen.getAllByRole('button')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button'));
  expect(onPress).toHaveBeenCalledTimes(1);
});
