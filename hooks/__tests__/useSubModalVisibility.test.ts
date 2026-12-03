/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render as renderTree, renderHook, screen } from '@testing-library/react';
import { createElement, startTransition, useState } from 'react';

import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

const render = (parentVisible = true) =>
  renderHook(({ visible }: { visible: boolean }) => useSubModalVisibility(visible), {
    initialProps: { visible: parentVisible },
  });

describe('useSubModalVisibility', () => {
  it('starts closed and opens through the returned setState', () => {
    const { result } = render();

    expect(result.current[0]).toBe(false);

    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);
  });

  // The whole point of the hook: a native Modal left open after its parent closes keeps
  // swallowing touches on every later render ("ghost modal").
  it('forces itself closed when the parent modal closes', () => {
    const { rerender, result } = render(true);

    act(() => result.current[1](true));
    expect(result.current[0]).toBe(true);

    act(() => rerender({ visible: false }));
    expect(result.current[0]).toBe(false);
  });

  it('leaves an open sub-modal alone while the parent stays visible', () => {
    const { rerender, result } = render(true);

    act(() => result.current[1](true));
    act(() => rerender({ visible: true }));

    expect(result.current[0]).toBe(true);
  });

  it('does not re-open the sub-modal when the parent becomes visible again', () => {
    const { rerender, result } = render(true);

    act(() => result.current[1](true));
    act(() => rerender({ visible: false }));
    act(() => rerender({ visible: true }));

    expect(result.current[0]).toBe(false);
  });

  it('supports the functional setState form, so call-sites need no changes', () => {
    const { result } = render();

    act(() => result.current[1]((prev) => !prev));
    expect(result.current[0]).toBe(true);
  });

  it('still closes when the parent closes while a lower-priority update is pending', async () => {
    function Probe() {
      const [parentVisible, setParentVisible] = useState(true);
      const [open, setOpen] = useSubModalState(parentVisible, false);

      return createElement(
        'div',
        null,
        createElement('button', { onClick: () => setOpen(true) }, 'open'),
        createElement(
          'button',
          {
            onClick: () => {
              startTransition(() => setOpen((current) => current));
              setParentVisible(false);
            },
          },
          'close parent'
        ),
        createElement('span', null, open ? 'sub-modal open' : 'sub-modal closed')
      );
    }

    renderTree(createElement(Probe));
    fireEvent.click(screen.getByText('open'));
    await settle();
    expect(screen.getByText('sub-modal open')).toBeTruthy();

    fireEvent.click(screen.getByText('close parent'));
    await settle();
    expect(screen.getByText('sub-modal closed')).toBeTruthy();
  });
});
