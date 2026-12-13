import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { RetroSessionButton } from '@/components/workout/session/RetroSessionButton';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({ fontStyle: 'italic' }) }));
jest.mock('@/components/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

describe('RetroSessionButton on the flat skin', () => {
  it('draws no plate or svg and keeps its role, label and press', () => {
    mockedTheme.mockReturnValue(depth);
    const onPress = jest.fn();
    const { container, getByRole } = render(
      <RetroSessionButton
        label="Finish workout"
        tone="lilac"
        stickerTone="primary"
        onPress={onPress}
      />
    );

    expect(container.querySelector('svg')).toBeNull();
    const button = getByRole('button');
    expect(button.textContent).toBe('Finish workout');
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('RetroSessionButton on the retro skin', () => {
  it('renders a plated surface with the display font, keeps role and invokes onPress', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const { container, getByRole, getByText } = render(
      <RetroSessionButton
        label="Finish workout"
        tone="lilac"
        stickerTone="primary"
        onPress={onPress}
      />
    );

    const padded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${retro.skin.plateOffset.md}px`
    );
    expect(padded.length).toBeGreaterThan(0);

    const label = getByText('Finish workout') as HTMLElement;
    expect(label.style.fontStyle).toBe('italic');

    const button = getByRole('button');
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws no plate, sets disabled state, and does not invoke onPress when disabled', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const { container, getByRole } = render(
      <RetroSessionButton
        label="Finish workout"
        tone="lilac"
        stickerTone="primary"
        disabled
        onPress={onPress}
      />
    );

    const padded = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${retro.skin.plateOffset.md}px`
    );
    expect(padded).toHaveLength(0);

    const button = getByRole('button');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
