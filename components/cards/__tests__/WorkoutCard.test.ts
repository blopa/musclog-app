import { formatLastCompletedTimestamp } from '@/components/cards/WorkoutCard';

jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('platework/src/skin/Sticker', () => ({ Sticker: () => null }));
jest.mock('@/components/StartWorkoutButton', () => ({ StartWorkoutButton: () => null }));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('platework/src/components/MenuButton', () => ({ MenuButton: () => null }));
jest.mock('platework/src/components/GenericCard', () => ({ GenericCard: () => null }));

const t = (key: string, options?: Record<string, unknown>) =>
  options && 'count' in options ? `${key}:${options.count}` : key;

describe('formatLastCompletedTimestamp', () => {
  it('treats yesterday evening as Yesterday the next morning (<24h elapsed)', () => {
    const yesterdayEvening = new Date(2026, 2, 10, 23, 0, 0).getTime();
    const thisMorning = new Date(2026, 2, 11, 7, 0, 0);

    expect(formatLastCompletedTimestamp(yesterdayEvening, t, thisMorning)).toBe('common.yesterday');
  });

  it('treats same calendar day as Today', () => {
    const morning = new Date(2026, 2, 11, 7, 0, 0).getTime();
    const evening = new Date(2026, 2, 11, 22, 0, 0);

    expect(formatLastCompletedTimestamp(morning, t, evening)).toBe('common.today');
  });

  it('guards future timestamps instead of producing negative days ago', () => {
    const future = new Date(2026, 2, 15, 10, 0, 0).getTime();
    const now = new Date(2026, 2, 11, 10, 0, 0);

    expect(formatLastCompletedTimestamp(future, t, now)).toBe('common.today');
  });

  it('handles spring-forward DST days by calendar day rather than 24h chunks', () => {
    // 2026-03-08 is US spring-forward DST (23h calendar day)
    const beforeDst = new Date(2026, 2, 8, 1, 0, 0).getTime();
    const nextDay = new Date(2026, 2, 9, 0, 30, 0);

    expect(formatLastCompletedTimestamp(beforeDst, t, nextDay)).toBe('common.yesterday');
  });
});
