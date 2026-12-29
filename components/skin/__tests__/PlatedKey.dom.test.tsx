import { fireEvent, render, screen } from '@testing-library/react';
import { PlatedKey } from 'platework/src/skin/PlatedKey';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const mockedTheme = jest.mocked(useTheme);

function renderKey(props: { disabled?: boolean; busy?: boolean; keepsLookWhenDisabled?: boolean }) {
  const onPress = jest.fn();
  const { container } = render(
    <PlatedKey face={40} tone="primary" accessibilityLabel="Send" onPress={onPress} {...props}>
      {(ink) => <Text testID="ink">{ink}</Text>}
    </PlatedKey>
  );

  return { onPress, markup: container.innerHTML, ink: screen.getByTestId('ink').textContent };
}

describe('PlatedKey', () => {
  const theme = THEMES['kinetic-retro'];

  beforeEach(() => {
    mockedTheme.mockReturnValue(theme);
  });

  it('draws a disabled key dashed, in faded ink', () => {
    const { onPress, markup, ink } = renderKey({ disabled: true });

    fireEvent.click(screen.getByLabelText('Send'));

    expect(onPress).not.toHaveBeenCalled();
    expect(markup).toContain('dashed');
    expect(ink).toBe(theme.colors.text.primary30);
  });

  it('keeps the normal look when busy even if also disabled, and ignores presses', () => {
    const { onPress, markup, ink } = renderKey({ disabled: true, busy: true });

    fireEvent.click(screen.getByLabelText('Send'));

    expect(onPress).not.toHaveBeenCalled();
    expect(markup).not.toContain('dashed');
    expect(ink).not.toBe(theme.colors.text.primary30);
  });

  it('keeps its look when a disabled key asks to, without saying it is busy', () => {
    const { onPress, markup, ink } = renderKey({ disabled: true, keepsLookWhenDisabled: true });

    fireEvent.click(screen.getByLabelText('Send'));

    expect(onPress).not.toHaveBeenCalled();
    expect(markup).not.toContain('dashed');
    expect(markup).not.toContain('aria-busy');
    expect(markup).toContain('aria-disabled');
    expect(ink).not.toBe(theme.colors.text.primary30);
  });

  it('keeps its look while busy and ignores presses', () => {
    const { onPress, markup, ink } = renderKey({ busy: true });

    fireEvent.click(screen.getByLabelText('Send'));

    expect(onPress).not.toHaveBeenCalled();
    expect(markup).not.toContain('dashed');
    expect(ink).not.toBe(theme.colors.text.primary30);
  });
});
