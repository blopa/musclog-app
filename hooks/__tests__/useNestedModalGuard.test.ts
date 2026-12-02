import { act, render, screen } from '@testing-library/react';
import { createElement } from 'react';

import { NestedModalContext, useNestedModalGuard } from '@/hooks/useNestedModalGuard';
import { setCurrentRoute } from '@/utils/currentRoute';
import { reportModalEvent } from '@/utils/modalTelemetry';
import {
  NESTED_MODAL_MAX_HOLD_MS,
  NESTED_MODAL_POLL_MS,
  NESTED_MODAL_SETTLE_MS,
} from '@/utils/nestedModals';

jest.mock('@/utils/modalTelemetry', () => ({ reportModalEvent: jest.fn() }));

type TreeProps = {
  parentVisible: boolean;
  child?: 'absent' | 'hidden' | 'visible';
  grandchild?: 'absent' | 'hidden' | 'visible';
};

function Grandchild({ visible }: { visible: boolean }) {
  useNestedModalGuard(visible);

  return null;
}

function Child({ visible, grandchild }: { visible: boolean; grandchild: TreeProps['grandchild'] }) {
  const { tracker, presented } = useNestedModalGuard(visible);

  return createElement(
    NestedModalContext.Provider,
    { value: tracker },
    createElement('span', { 'data-testid': 'child' }, String(presented)),
    grandchild === 'absent' || grandchild === undefined
      ? null
      : createElement(Grandchild, { visible: grandchild === 'visible' })
  );
}

function Tree({ parentVisible, child = 'absent', grandchild = 'absent' }: TreeProps) {
  const { tracker, presented } = useNestedModalGuard(parentVisible);

  return createElement(
    NestedModalContext.Provider,
    { value: tracker },
    createElement('span', { 'data-testid': 'parent' }, String(presented)),
    child === 'absent' ? null : createElement(Child, { visible: child === 'visible', grandchild })
  );
}

const parentPresented = () => screen.getByTestId('parent').textContent;
const childPresented = () => screen.getByTestId('child').textContent;

function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

describe('useNestedModalGuard', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 2, 12, 0, 0, 0));
    jest.mocked(reportModalEvent).mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('follows visible with no nested modal involved', () => {
    const { rerender } = render(createElement(Tree, { parentVisible: true }));
    expect(parentPresented()).toBe('true');

    rerender(createElement(Tree, { parentVisible: false }));
    expect(parentPresented()).toBe('false');

    rerender(createElement(Tree, { parentVisible: true }));
    expect(parentPresented()).toBe('true');
  });

  it('keeps the parent presented while a nested modal is unmounted in the same update', () => {
    const { rerender } = render(createElement(Tree, { parentVisible: true, child: 'visible' }));

    rerender(createElement(Tree, { parentVisible: false, child: 'absent' }));
    expect(parentPresented()).toBe('true');

    advance(NESTED_MODAL_SETTLE_MS - 1);
    expect(parentPresented()).toBe('true');

    advance(NESTED_MODAL_POLL_MS + 1);
    expect(parentPresented()).toBe('false');
  });

  it('keeps the parent presented while a nested modal is hidden in the same update', () => {
    const { rerender } = render(createElement(Tree, { parentVisible: true, child: 'visible' }));

    rerender(createElement(Tree, { parentVisible: false, child: 'hidden' }));
    expect(parentPresented()).toBe('true');
    expect(childPresented()).toBe('false');

    advance(NESTED_MODAL_SETTLE_MS + NESTED_MODAL_POLL_MS);
    expect(parentPresented()).toBe('false');
  });

  it('does not delay the parent once the nested modal finished dismissing long ago', () => {
    const { rerender } = render(createElement(Tree, { parentVisible: true, child: 'visible' }));

    rerender(createElement(Tree, { parentVisible: true, child: 'hidden' }));
    advance(NESTED_MODAL_SETTLE_MS + 1);

    rerender(createElement(Tree, { parentVisible: false, child: 'hidden' }));
    expect(parentPresented()).toBe('false');
  });

  it('gives up after the maximum hold when a nested modal never goes away', () => {
    const { rerender } = render(createElement(Tree, { parentVisible: true, child: 'visible' }));

    rerender(createElement(Tree, { parentVisible: false, child: 'visible' }));
    advance(NESTED_MODAL_MAX_HOLD_MS - NESTED_MODAL_POLL_MS);
    expect(parentPresented()).toBe('true');

    advance(NESTED_MODAL_POLL_MS * 2);
    expect(parentPresented()).toBe('false');
  });

  it('reports the guard giving up while a nested modal is still presented', () => {
    setCurrentRoute(['app', '(tabs)', 'nutrition', 'food']);
    const { rerender } = render(createElement(Tree, { parentVisible: true, child: 'visible' }));

    rerender(createElement(Tree, { parentVisible: false, child: 'visible' }));
    advance(NESTED_MODAL_MAX_HOLD_MS * 3);

    expect(reportModalEvent).toHaveBeenCalledTimes(1);
    expect(reportModalEvent).toHaveBeenCalledWith(
      'ios-modal-hold-expired',
      'nested-still-presented',
      {
        stillPresented: '1',
        route: 'app/(tabs)/nutrition/food',
      }
    );
  });

  it('reports nothing when the hold ends because the nested modal left', () => {
    const { rerender } = render(createElement(Tree, { parentVisible: true, child: 'visible' }));

    rerender(createElement(Tree, { parentVisible: false, child: 'absent' }));
    advance(NESTED_MODAL_MAX_HOLD_MS * 3);

    expect(parentPresented()).toBe('false');
    expect(reportModalEvent).not.toHaveBeenCalled();
  });

  it('reports nothing when the nested modal left but the settle time was cut short', () => {
    const { rerender } = render(createElement(Tree, { parentVisible: true, child: 'visible' }));

    rerender(createElement(Tree, { parentVisible: false, child: 'visible' }));
    advance(NESTED_MODAL_MAX_HOLD_MS - NESTED_MODAL_POLL_MS * 2);
    rerender(createElement(Tree, { parentVisible: false, child: 'absent' }));
    advance(NESTED_MODAL_MAX_HOLD_MS);

    expect(parentPresented()).toBe('false');
    expect(reportModalEvent).not.toHaveBeenCalled();
  });

  it('cancels the hold when the parent is shown again', () => {
    const { rerender } = render(createElement(Tree, { parentVisible: true, child: 'visible' }));

    rerender(createElement(Tree, { parentVisible: false, child: 'absent' }));
    rerender(createElement(Tree, { parentVisible: true, child: 'absent' }));
    advance(NESTED_MODAL_MAX_HOLD_MS * 2);

    expect(parentPresented()).toBe('true');
  });

  it('holds a middle modal while its own nested modal is closing, and the root behind it', () => {
    const { rerender } = render(
      createElement(Tree, { parentVisible: true, child: 'visible', grandchild: 'visible' })
    );

    rerender(createElement(Tree, { parentVisible: false, child: 'hidden', grandchild: 'absent' }));
    expect(parentPresented()).toBe('true');
    expect(childPresented()).toBe('true');

    advance(NESTED_MODAL_SETTLE_MS + NESTED_MODAL_POLL_MS);
    expect(childPresented()).toBe('false');

    advance(NESTED_MODAL_SETTLE_MS + NESTED_MODAL_POLL_MS);
    expect(parentPresented()).toBe('false');
  });
});
