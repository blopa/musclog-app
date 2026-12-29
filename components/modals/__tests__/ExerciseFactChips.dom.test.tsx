import { render, screen } from '@testing-library/react';

import { type ExerciseFact, ExerciseFactChips } from '@/components/modals/ExerciseFactChips';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('platework/src/hooks/usePlatedSkin', () => ({
  usePlatedSkin: () => ({
    tones: new Proxy(
      {},
      {
        get: () => ({ ink: '#111111', inkSoft: '#222222', fill: '#333333' }),
      }
    ),
  }),
}));
jest.mock('platework/src/skin/SkinSurface', () => ({
  SkinSurface: ({ children }: { children?: React.ReactNode }) =>
    require('react').createElement('div', null, children),
}));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

const facts: ExerciseFact[] = [
  { caption: 'Primary muscle', value: 'Chest', tone: 'primary' },
  { caption: 'Equipment', value: 'Barbell', tone: 'cyan' },
  { caption: 'Mechanic', value: 'Compound', tone: 'yellow' },
];

describe('ExerciseFactChips', () => {
  it.each([
    ['flat', depth],
    ['plated', retro],
  ])('renders every caption and value in the %s skin', (_name, theme) => {
    mockedTheme.mockReturnValue(theme);
    render(<ExerciseFactChips facts={facts} />);

    for (const fact of facts) {
      expect(screen.getByText(fact.caption)).toBeTruthy();
      expect(screen.getByText(fact.value)).toBeTruthy();
    }
  });

  it('fills only the first flat pill with the accent colour', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<ExerciseFactChips facts={facts} />);

    const reference = document.createElement('div');
    reference.style.backgroundColor = depth.colors.accent.primary;

    const firstPill = screen.getByText('Primary muscle').parentElement as HTMLElement;
    const secondPill = screen.getByText('Equipment').parentElement as HTMLElement;

    expect(firstPill.style.backgroundColor).toBe(reference.style.backgroundColor);
    expect(secondPill.style.backgroundColor).not.toBe(reference.style.backgroundColor);
    expect(container.firstElementChild).toBeTruthy();
  });
});
