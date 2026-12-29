import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { RestTimerBar } from '@/components/workout/session/RestTimerBar';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({
  useDisplayFont: () => ({ fontStyle: 'italic' }),
}));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ restTimerHaptics: false, restHeadsUpSeconds: 10 }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number, options?: { minimumIntegerDigits?: number }) =>
      String(value).padStart(options?.minimumIntegerDigits ?? 1, '0'),
  }),
}));
jest.mock('@/components/workout/session/RestGame', () => ({
  RestGame: () => null,
  useRestGameAvailable: () => false,
}));
jest.mock('platework/src/components/Chip', () => ({ Chip: () => null }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('lucide-react-native', () => ({
  Timer: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode }) =>
      require('react').createElement(tag, props, children);
  return { __esModule: true, default: host('svg'), Path: host('path') };
});

describe('RestTimerBar skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('keeps the timer action on %s', (name) => {
    const theme = THEMES[name];
    jest.mocked(useTheme).mockReturnValue(theme);
    const onToggleExpanded = jest.fn();
    const { container, getByRole, getByText } = render(
      <RestTimerBar
        remaining={30}
        restId={1}
        total={60}
        defaultRest={60}
        expanded={false}
        onToggleExpanded={onToggleExpanded}
        onStart={jest.fn()}
        onStop={jest.fn()}
        onAdjust={jest.fn()}
      />
    );
    fireEvent.click(getByRole('button', { name: 'trainingFlow.rest 0:30' }));
    expect(onToggleExpanded).toHaveBeenCalledTimes(1);
    expect(getByText('0:30')).toBeTruthy();
    if (name === 'kinetic-retro') {
      expect((getByText('0:30') as HTMLElement).style.fontStyle).toBe('italic');
      expect(
        Array.from(container.querySelectorAll<HTMLElement>('div')).some(
          (node) => getComputedStyle(node).borderTopWidth === `${theme.skin.outline.regular}px`
        )
      ).toBe(true);
    } else {
      expect(container.querySelector('svg')).toBeNull();
      expect((getByText('0:30') as HTMLElement).style.fontStyle).toBe('');
    }
  });
});
