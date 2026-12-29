import { fireEvent, render } from '@testing-library/react';
import type { LucideIcon } from 'lucide-react-native';
import { ActionButton } from 'platework/src/components/ActionButton';
import type { ReactNode } from 'react';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode }) =>
      require('react').createElement(tag, props, children);
  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const Icon = (() => null) as unknown as LucideIcon;
const mockedTheme = jest.mocked(useTheme);

describe('ActionButton skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)(
    'keeps the label and press on %s',
    (themeName) => {
      const theme = THEMES[themeName];
      mockedTheme.mockReturnValue(theme);
      const onPress = jest.fn();
      const { container, getByRole, getByText } = render(
        <ActionButton
          tone="accent"
          skinTone="cyan"
          label="Log food"
          icon={Icon}
          onPress={onPress}
        />
      );
      const button = getByRole('button', { name: 'Log food' });
      fireEvent.click(button);
      expect(onPress).toHaveBeenCalledTimes(1);
      expect(getByText('Log food')).toBeTruthy();
      const padded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
        (node) => node.style.paddingRight === `${theme.skin.plateOffset.sm}px`
      );
      if (themeName === 'kinetic-retro') {
        expect(padded.length).toBeGreaterThan(0);
        expect((getByText('Log food') as HTMLElement).style.color).toBeTruthy();
        const stickerFaces = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
          (node) => node.style.width === `${theme.size['8']}px`
        );
        expect(stickerFaces.length).toBeGreaterThan(0);
        expect(theme.size['8']).toBeGreaterThan(theme.iconSize.lg);
      } else {
        expect(container.querySelector('svg')).toBeNull();
        expect(padded).toHaveLength(0);
      }
    }
  );
});
