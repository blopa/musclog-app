import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { SelectModal } from '@/components/modals/SelectModal';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/utils/webPhoneFrame', () => ({ useWebModalLayerStyle: () => ({}) }));
jest.mock('@/hooks/useScrollFade', () => ({
  useScrollFade: () => ({
    scrollProps: { testID: 'choices' },
    FadeIndicator: <div data-testid="scroll-cue" />,
  }),
}));
jest.mock('@/components/theme/Modal', () => ({
  Modal: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/theme/Button', () => ({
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

describe('SelectModal skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('preserves interaction with %s', (id) => {
    const theme = THEMES[id];
    jest.mocked(useTheme).mockReturnValue(theme);
    const action = jest.fn();
    const { container } = render(
      <SelectModal
        visible
        onClose={jest.fn()}
        title="Dialog title"
        options={[{ label: 'Choice', value: 'a' }]}
        selectedValue="a"
        onSelect={action}
      />
    );
    expect(screen.getByText('Dialog title')).toBeTruthy();
    const scroller = screen.getByTestId('choices');
    expect(scroller.contains(screen.getByText('Choice'))).toBe(true);
    expect(screen.getByTestId('scroll-cue').parentElement).toBe(scroller.parentElement);
    fireEvent.click(screen.getByText('Choice'));
    expect(action).toHaveBeenCalledWith('a');
    const surface = screen.queryByTestId('select-skin-surface');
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
