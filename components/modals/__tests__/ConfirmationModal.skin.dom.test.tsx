import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/utils/webPhoneFrame', () => ({ useWebModalLayerStyle: () => ({}) }));
jest.mock('platework/src/hooks/useScrollFade', () => ({
  useScrollFade: () => ({ scrollProps: {}, FadeIndicator: null }),
}));
jest.mock('@/components/theme/Modal', () => ({
  Modal: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('lucide-react-native', () => ({ X: () => <span />, Check: () => <span /> }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);
  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Circle: host('circle'),
    G: host('g'),
    Polygon: host('polygon'),
  };
});

describe('ConfirmationModal skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('preserves interaction with %s', (id) => {
    const theme = THEMES[id];
    jest.mocked(useTheme).mockReturnValue(theme);
    const action = jest.fn();
    const { container } = render(
      <ConfirmationModal
        visible
        onClose={jest.fn()}
        onConfirm={action}
        title="Dialog title"
        message="Message"
        confirmLabel="Agree"
        cancelLabel="Cancel"
        scrollable
      />
    );
    expect(screen.getByText('Dialog title')).toBeTruthy();
    expect(screen.getByText('Message')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Agree' }));
    expect(action).toHaveBeenCalledTimes(1);
    const surface = screen.queryByTestId('confirmation-skin-surface');
    if (id === 'kinetic-depth') {
      expect(surface).toBeNull();
      expect(container.querySelector('svg')).toBeNull();
    } else {
      expect(surface).not.toBeNull();
      expect(surface?.style.paddingRight).toBe(`${theme.skin.plateOffset.lg}px`);
      expect(surface?.style.paddingBottom).toBe(`${theme.skin.plateOffset.lg}px`);
      const face = Array.from(surface!.querySelectorAll('div')).find(
        (el) =>
          el.style.borderTopWidth === `${theme.skin.outline.strong}px` &&
          getComputedStyle(el).backgroundColor === hexToRgb(theme.skin.tones!.dark.fill)
      );
      expect(face).toBeTruthy();
      expect(face && face.style.borderTopColor.replace(/\s/g, '')).toBe(
        hexToRgba(theme.skin.tones!.dark.outline)
      );
    }
  });
});

function hexToRgb(hex: string) {
  const value = hex.replace('#', '');
  return `rgb(${parseInt(value.slice(0, 2), 16)}, ${parseInt(value.slice(2, 4), 16)}, ${parseInt(value.slice(4, 6), 16)})`;
}

function hexToRgba(hex: string) {
  const rgb = hexToRgb(hex).replace('rgb(', '').replace(')', '').replace(/\s/g, '');
  return `rgba(${rgb},1.00)`;
}
