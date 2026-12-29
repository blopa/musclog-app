/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WeeklyMuscleSetsCard } from '@/components/progress/WeeklyMuscleSetsCard';
import { useTheme } from '@/hooks/useTheme';
import { resolveTheme, THEMES } from '@/theme';
import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import type { MuscleLoadEntry } from '@/utils/muscleLoad';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number) => String(Math.round(value)),
    formatDecimal: (value: number) => String(value),
  }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key}:${JSON.stringify(options)}` : key,
  }),
}));
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => (
    <div data-testid="generic-card">{children}</div>
  ),
}));
jest.mock('platework/src/skin/PlatedBandCard', () => ({
  PlatedBandCard: ({
    title,
    tone,
    children,
  }: {
    title: string;
    tone: string;
    children: ReactNode;
  }) => (
    <div data-testid="plated-band-card" data-tone={tone}>
      <h2>{title}</h2>
      {children}
    </div>
  ),
}));
jest.mock('platework/src/skin/SkinReadout', () => ({
  SkinReadout: ({ accent, children }: { accent?: string; children: ReactNode }) => (
    <div data-testid="skin-readout" data-accent={accent ?? ''}>
      {children}
    </div>
  ),
}));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];
const platedScope = resolveTheme('kinetic-scope', { isPlated: true });

function makeLoad(entries: MuscleLoadEntry[]): Map<MuscleSlug, MuscleLoadEntry> {
  return new Map(entries.map((entry) => [entry.slug, entry]));
}

const sampleLoad = makeLoad([
  { slug: 'chest', recentLoad: 5, weeklySets: 14, level: 2, weeklyStatus: 'within' },
  { slug: 'upper-back', recentLoad: 2, weeklySets: 6, level: 1, weeklyStatus: 'below' },
  { slug: 'quadriceps', recentLoad: 7, weeklySets: 22, level: 3, weeklyStatus: 'above' },
  { slug: 'hamstring', recentLoad: 4, weeklySets: 10, level: 2, weeklyStatus: 'within' },
]);

describe('WeeklyMuscleSetsCard', () => {
  it('returns null when load has no muscles with weeklySets > 0', () => {
    mockedTheme.mockReturnValue(depth);

    const { container, rerender } = render(<WeeklyMuscleSetsCard load={new Map()} />);
    expect(container.firstChild).toBeNull();

    rerender(
      <WeeklyMuscleSetsCard
        load={makeLoad([
          { slug: 'chest', recentLoad: 1, weeklySets: 0, level: 1, weeklyStatus: 'below' },
        ])}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it.each([
    ['flat (kinetic-depth)', depth, false],
    ['plated (kinetic-retro)', retro, true],
    ['plated (kinetic-scope)', platedScope, true],
  ])('renders rows, statuses, balance readouts, and footnote on %s', (_name, theme, plated) => {
    mockedTheme.mockReturnValue(theme);
    const { container } = render(<WeeklyMuscleSetsCard load={sampleLoad} />);
    const text = container.textContent ?? '';

    for (const piece of [
      'muscleLoad.weekly.title',
      'muscleLoad.muscles.chest',
      'muscleLoad.muscles.upperBack',
      'muscleLoad.muscles.quadriceps',
      'muscleLoad.muscles.hamstring',
      'muscleLoad.weekly.setCount:{"count":14,"value":"14"}',
      'muscleLoad.weekly.setCount:{"count":6,"value":"6"}',
      'muscleLoad.weekly.setCount:{"count":22,"value":"22"}',
      'muscleLoad.weekly.setCount:{"count":10,"value":"10"}',
      'muscleLoad.weekly.statusWithin:{"min":"10","max":"20"}',
      'muscleLoad.weekly.statusBelow:{"min":"10"}',
      'muscleLoad.weekly.statusAbove:{"max":"20"}',
      'muscleLoad.weekly.pushSets:{"count":14,"value":"14"}',
      'muscleLoad.weekly.pullSets:{"count":6,"value":"6"}',
      'muscleLoad.weekly.quadSets:{"count":22,"value":"22"}',
      'muscleLoad.weekly.hamstringSets:{"count":10,"value":"10"}',
      'muscleLoad.weekly.footnote',
    ]) {
      expect(text).toContain(piece);
    }

    expect(
      screen.getByLabelText(
        'muscleLoad.weekly.pairLine:{"first":"muscleLoad.weekly.pushSets:{\\"count\\":14,\\"value\\":\\"14\\"}","second":"muscleLoad.weekly.pullSets:{\\"count\\":6,\\"value\\":\\"6\\"}"}'
      )
    ).toBeTruthy();
    expect(
      screen.getByLabelText(
        'muscleLoad.weekly.pairLine:{"first":"muscleLoad.weekly.quadSets:{\\"count\\":22,\\"value\\":\\"22\\"}","second":"muscleLoad.weekly.hamstringSets:{\\"count\\":10,\\"value\\":\\"10\\"}"}'
      )
    ).toBeTruthy();

    if (plated) {
      const bandCard = screen.getByTestId('plated-band-card');
      expect(bandCard.getAttribute('data-tone')).toBe('cyan');
      expect(screen.queryByTestId('generic-card')).toBeNull();
      const readouts = screen.getAllByTestId('skin-readout');
      expect(readouts).toHaveLength(2);
      expect(readouts[0].getAttribute('data-accent')).toBe(theme.colors.accent.primary);
      expect(readouts[1].getAttribute('data-accent')).toBe(theme.colors.accent.primary);
    } else {
      expect(screen.getByTestId('generic-card')).toBeTruthy();
      expect(screen.queryByTestId('plated-band-card')).toBeNull();
      expect(screen.queryAllByTestId('skin-readout')).toHaveLength(0);
    }
  });

  it('renders zero-total balance readouts without accent on plated themes', () => {
    mockedTheme.mockReturnValue(platedScope);
    render(
      <WeeklyMuscleSetsCard
        load={makeLoad([
          { slug: 'abs', recentLoad: 2, weeklySets: 4, level: 1, weeklyStatus: 'below' },
        ])}
      />
    );

    const readouts = screen.getAllByTestId('skin-readout');
    expect(readouts).toHaveLength(2);
    expect(readouts[0].getAttribute('data-accent')).toBe('');
    expect(readouts[1].getAttribute('data-accent')).toBe('');
  });
});
