import { homeSections } from '@/components/home/homeSections';
import type { HomeSummaryCard } from '@/constants/settings';
import { TRACKING_FOCUSES, type TrackingFocus } from '@/constants/trackingFocus';

const CARDS: HomeSummaryCard[] = ['daily_summary', 'weekly_streak'];

describe('homeSections', () => {
  it.each([
    ['both', 'daily_summary', 'daily'],
    ['both', 'weekly_streak', 'weekly'],
    ['nutrition', 'daily_summary', 'daily'],
    ['nutrition', 'weekly_streak', 'daily'],
    ['workout', 'daily_summary', 'weekly'],
    ['workout', 'weekly_streak', 'weekly'],
  ] as const)('shows the %s focus with the %s card as the %s summary', (focus, card, summary) => {
    expect(homeSections(focus, card, false).summary).toBe(summary);
  });

  it.each(TRACKING_FOCUSES)('lists the recent sections of what the %s focus tracks', (focus) => {
    const sections = homeSections(focus, 'daily_summary', false);

    expect(sections.food).toBe(focus !== 'workout');
    expect(sections.workouts).toBe(focus !== 'nutrition');
  });

  it('gives the full workout card only to a focus without food', () => {
    const full = (focus: TrackingFocus) =>
      homeSections(focus, 'daily_summary', false).fullWorkoutToday;

    expect(full('workout')).toBe(true);
    expect(full('both')).toBe(false);
    expect(full('nutrition')).toBe(false);
  });

  it('counts the food streak in the weekly summary only where food is tracked', () => {
    expect(homeSections('workout', 'daily_summary', false).weeklyIncludesFoodStreak).toBe(false);
    expect(homeSections('both', 'weekly_streak', false).weeklyIncludesFoodStreak).toBe(true);
  });

  it('lets the steps footer show eaten only when the summary above it does not', () => {
    expect(homeSections('both', 'weekly_streak', true).footerCardShowsEaten).toBe(false);
    expect(homeSections('both', 'daily_summary', true).footerCardShowsEaten).toBe(true);
    expect(homeSections('nutrition', 'weekly_streak', true).footerCardShowsEaten).toBe(true);
    expect(homeSections('workout', 'weekly_streak', true).footerCardShowsEaten).toBe(true);
  });

  it.each(
    TRACKING_FOCUSES.flatMap((focus) =>
      CARDS.flatMap((card) => [true, false].map((steps) => [focus, card, steps] as const))
    )
  )(
    'reads the day of food for %s / %s / steps %s only when something shows it',
    (focus, card, steps) => {
      const sections = homeSections(focus, card, steps);
      const showsIt = sections.food && (sections.summary === 'daily' || steps);

      expect(sections.needsDailyNutrition).toBe(showsIt);
    }
  );
});
