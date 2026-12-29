import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { HomeActionsPicker } from '@/components/home/HomeActionsPicker';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('react-native-reanimated', () => {
  const transition = {
    springify: () => transition,
    damping: () => transition,
    stiffness: () => {},
  };

  return {
    __esModule: true,
    default: {
      View: ({ children }: { children: ReactNode }) =>
        require('react').createElement('div', null, children),
    },
    LinearTransition: transition,
    useSharedValue: () => ({ get: () => 0, set: () => {} }),
    useAnimatedStyle: () => ({}),
    withTiming: (value: number) => value,
  };
});
jest.mock('@/components/home/homeActions', () => ({
  HOME_ACTIONS: new Proxy(
    {},
    { get: (_target, key) => ({ icon: () => null, labelKey: String(key) }) }
  ),
  homeActionListLabel: (label: string) => label,
  orderHomeActionRows: (selected: string[], available: string[]) => [
    ...selected,
    ...available.filter((key) => !selected.includes(key)),
  ],
}));
jest.mock('platework/src/skin/SkinSurface', () => ({
  SkinSurface: ({ children }: { children: ReactNode }) =>
    require('react').createElement('div', null, children),
}));
jest.mock('lucide-react-native', () => ({
  Check: () => require('react').createElement('span', null, 'check'),
  Plus: () => require('react').createElement('span', null, 'plus'),
}));

describe('HomeActionsPicker skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)(
    'shows the pick order of the chosen actions on %s',
    (themeId) => {
      jest.mocked(useTheme).mockReturnValue(THEMES[themeId]);
      render(
        <HomeActionsPicker
          selected={['track_food', 'start_workout']}
          available={['start_workout', 'track_food', 'add_note']}
          onChange={jest.fn()}
        />
      );

      const rows = screen.getAllByRole('checkbox');
      expect(rows[0].textContent).toContain('track_food');
      expect(rows[0].textContent).toContain('1');
      expect(rows[1].textContent).toContain('start_workout');
      expect(rows[1].textContent).toContain('2');
      expect(screen.queryByText('check')).toBeNull();
    }
  );
});
