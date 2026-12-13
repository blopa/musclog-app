import { render, screen } from '@testing-library/react';

import { DailySummaryEmptyState } from '@/components/cards/DailySummaryCard/DailySummaryEmptyState';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/components/theme/Button', () => ({ Button: () => null }));

const mockedTheme = jest.mocked(useTheme);

function cssColor(color: string) {
  const element = document.createElement('div');
  element.style.color = color;

  return element.style.color;
}

describe('DailySummaryEmptyState', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)(
    'prints its copy in the ink of the %s summary card',
    (themeId) => {
      const theme = THEMES[themeId];
      mockedTheme.mockReturnValue(theme);
      render(<DailySummaryEmptyState />);

      for (const key of ['dailySummaryCard.dailySummary', 'dailySummaryCard.setGoalsToTrack']) {
        expect(getComputedStyle(screen.getByText(key)).color).toBe(
          cssColor(theme.colors.colorfulCard.inkSecondary)
        );
      }
    }
  );
});
