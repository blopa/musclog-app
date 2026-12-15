import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { HomeActionsRow } from '@/components/home/HomeActionsRow';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useAvailableHomeActions', () => ({
  useAvailableHomeActions: () => ['start_workout', 'track_food', 'my_meals', 'add_note'],
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ trackingFocus: 'both' }),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('lucide-react-native', () => ({
  BookOpen: () => null,
  Camera: () => null,
  Dumbbell: () => null,
  Footprints: () => null,
  NotebookPen: () => null,
  ScanLine: () => null,
  UtensilsCrossed: () => null,
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode }) =>
      require('react').createElement(tag, props, children);
  return { __esModule: true, default: host('svg'), Path: host('path') };
});

describe('HomeActionsRow skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('keeps the action grid on %s', (name) => {
    const theme = THEMES[name];
    jest.mocked(useTheme).mockReturnValue(theme);
    const onActionPress = jest.fn();
    const { container, getAllByRole } = render(
      <HomeActionsRow
        selected={['start_workout', 'track_food', 'my_meals', 'add_note']}
        onActionPress={onActionPress}
      />
    );
    const buttons = getAllByRole('button');
    expect(buttons).toHaveLength(4);
    fireEvent.click(buttons[1]);
    expect(onActionPress).toHaveBeenCalledWith('track_food');
    const padded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${theme.skin.plateOffset.sm}px`
    );
    if (name === 'kinetic-retro') {
      expect(padded.length).toBeGreaterThanOrEqual(4);
      for (const [index, tone] of (['primary', 'cyan', 'pink', 'orange'] as const).entries()) {
        const label = buttons[index].querySelector('[dir=auto]') as HTMLElement;
        const expected = document.createElement('div');
        expected.style.color = theme.skin.tones![tone].ink;
        expect(label.style.color).toBe(expected.style.color);
      }
    } else {
      expect(padded).toHaveLength(0);
      expect(container.querySelector('svg')).toBeNull();
    }
  });
});
