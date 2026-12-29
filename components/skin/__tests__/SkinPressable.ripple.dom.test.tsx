import { render, screen } from '@testing-library/react';
import { SkinPressable } from 'platework/src/skin/SkinBox';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockPressableProps: Record<string, unknown>[] = [];

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement, forwardRef } = jest.requireActual('react');
  return {
    ...actual,
    Pressable: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      mockPressableProps.push(props);
      return createElement(actual.Pressable, { ...props, ref });
    }),
  };
});

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];

describe('SkinPressable ripple props', () => {
  beforeEach(() => {
    mockPressableProps.length = 0;
  });

  it('passes the ripple props through on the flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const onPress = jest.fn();
    render(
      <SkinPressable android_ripple={{ color: 'red' }} unstable_pressDelay={130} onPress={onPress}>
        Tap
      </SkinPressable>
    );

    const outer = mockPressableProps[0];
    expect(outer.android_ripple).toEqual({ color: 'red' });
    expect(outer.unstable_pressDelay).toBe(130);
    expect(screen.getByText('Tap')).toBeTruthy();
  });
});
