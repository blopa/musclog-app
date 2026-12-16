import { fireEvent, render, screen } from '@testing-library/react';

import { DailySummaryEmptyState } from '@/components/cards/DailySummaryCard/DailySummaryEmptyState';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

type MockButtonProps = { label: string; onPress?: () => void };

function mockRenderButton({ label, onPress }: MockButtonProps) {
  const { createElement } = require('react');

  return createElement('button', { onClick: onPress, type: 'button' }, label);
}

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/components/theme/Button', () => ({
  Button: (props: MockButtonProps) => mockRenderButton(props),
}));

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

  it('asks the person to finish setup and calls onSetGoals from the setup button', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const onSetGoals = jest.fn();
    render(<DailySummaryEmptyState needsSetup onSetGoals={onSetGoals} />);

    expect(screen.getByText('dailySummaryCard.finishSetupNote')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'common.finishSetup' }));
    expect(onSetGoals).toHaveBeenCalledTimes(1);
  });

  it('offers goal setting without setup copy when the person has a profile', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    render(<DailySummaryEmptyState onSetGoals={jest.fn()} />);

    expect(screen.getByText('dailySummaryCard.setGoalsToTrack')).toBeTruthy();
    expect(screen.queryByText('dailySummaryCard.finishSetupNote')).toBeNull();
    expect(screen.getByRole('button', { name: 'dailySummaryCard.setGoals' })).toBeTruthy();
  });
});
