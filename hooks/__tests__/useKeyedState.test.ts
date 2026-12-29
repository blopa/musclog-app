/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { createElement, startTransition, useState } from 'react';

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('useKeyedState', () => {
  it('seeds on mount and again whenever a dependency changes', () => {
    const seed = jest.fn((label: string) => `seeded ${label}`);
    const { result, rerender } = renderHook(
      ({ label, unit }) => useKeyedState(() => seed(label), [label, unit])[0],
      { initialProps: { label: 'a', unit: 'kg' } }
    );

    expect(result.current).toBe('seeded a');

    rerender({ label: 'a', unit: 'kg' });
    expect(seed).toHaveBeenCalledTimes(1);

    rerender({ label: 'a', unit: 'lb' });
    expect(result.current).toBe('seeded a');
    expect(seed).toHaveBeenCalledTimes(2);

    rerender({ label: 'b', unit: 'lb' });
    expect(result.current).toBe('seeded b');
  });

  it('keeps edits until a dependency changes', () => {
    const { result, rerender } = renderHook(({ id }) => useKeyedState(() => 0, [id]), {
      initialProps: { id: 'x' },
    });

    act(() => result.current[1](5));
    act(() => result.current[1]((value) => value + 1));
    rerender({ id: 'x' });
    expect(result.current[0]).toBe(6);

    rerender({ id: 'y' });
    expect(result.current[0]).toBe(0);
  });

  it('hands the seed the previous value and dependencies', () => {
    const { result, rerender } = renderHook(
      ({ open }) =>
        useKeyedState<string>((previous) => (previous && open ? previous.value : 'closed'), [open]),
      { initialProps: { open: true } }
    );

    act(() => result.current[1]('typed'));
    rerender({ open: true });
    expect(result.current[0]).toBe('typed');

    rerender({ open: false });
    expect(result.current[0]).toBe('closed');
  });

  it('keeps the same setter across renders', () => {
    const { result, rerender } = renderHook(({ id }) => useKeyedState(() => id, [id]), {
      initialProps: { id: 1 },
    });
    const first = result.current[1];

    rerender({ id: 2 });
    expect(result.current[1]).toBe(first);
  });

  it('does not re-render when a setter keeps the value', () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useKeyedState(() => 'same', []);
    });
    const before = renders;

    act(() => result.current[1]((value) => value));
    expect(renders).toBe(before);
  });

  it('keeps a re-seed that races a pending lower-priority update', async () => {
    function Probe() {
      const [count, setCount] = useState(0);
      const [label, setLabel] = useKeyedState(() => String(count), [count]);

      return createElement(
        'button',
        {
          onClick: () => {
            startTransition(() => setLabel((current) => current));
            setCount((value) => value + 1);
          },
        },
        `${count}:${label}`
      );
    }

    render(createElement(Probe));

    fireEvent.click(screen.getByRole('button'));
    await settle();
    expect(screen.getByRole('button').textContent).toBe('1:1');

    fireEvent.click(screen.getByRole('button'));
    await settle();
    expect(screen.getByRole('button').textContent).toBe('2:2');
  });
});
