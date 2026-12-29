import { act, renderHook } from '@testing-library/react';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import type { LayoutChangeEvent } from 'react-native';

function layout(width: number): LayoutChangeEvent {
  return { nativeEvent: { layout: { x: 0, y: 0, width, height: 24 } } } as LayoutChangeEvent;
}

it('keeps the previous usable width through hidden or invalid measurements', () => {
  const { result } = renderHook(useMeasuredWidth);
  act(() => result.current.onLayout(layout(0)));
  expect(result.current.width).toBeNull();

  act(() => result.current.onLayout(layout(164)));
  for (const width of [0, -1, NaN, Infinity]) {
    act(() => result.current.onLayout(layout(width)));
    expect(result.current.width).toBe(164);
  }

  act(() => result.current.onLayout(layout(105)));
  expect(result.current.width).toBe(105);
});
