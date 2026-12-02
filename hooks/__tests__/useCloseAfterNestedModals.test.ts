import { act, render, screen } from '@testing-library/react';
import { createElement } from 'react';

import {
  NestedModalContext,
  NestedModalScope,
  useCloseAfterNestedModals,
  useNestedModalGuard,
} from '@/hooks/useNestedModalGuard';
import { setCurrentRoute } from '@/utils/currentRoute';
import { reportModalEvent } from '@/utils/modalTelemetry';
import {
  NESTED_MODAL_MAX_HOLD_MS,
  NESTED_MODAL_POLL_MS,
  NESTED_MODAL_SETTLE_MS,
} from '@/utils/nestedModals';

jest.mock('@/utils/modalTelemetry', () => ({ reportModalEvent: jest.fn() }));

function NestedModal({ visible }: { visible: boolean }) {
  useNestedModalGuard(visible);

  return createElement('span', { 'data-testid': 'nested' });
}

type HostProps = {
  onClose: () => void;
  nested: 'absent' | 'visible';
  register?: (close: () => void) => void;
  hostVisible?: boolean;
};

function Host({ onClose, nested, register, hostVisible = true }: HostProps) {
  const closer = useCloseAfterNestedModals(onClose);
  const { tracker, presented } = useNestedModalGuard(hostVisible);
  register?.(closer.closeAfterNested);

  return createElement(
    NestedModalContext.Provider,
    { value: tracker },
    createElement('span', { 'data-testid': 'host' }, String(presented)),
    createElement(
      NestedModalScope,
      { closer },
      nested === 'absent' ? null : createElement(NestedModal, { visible: true })
    )
  );
}

function setup(nested: HostProps['nested']) {
  const onClose = jest.fn();
  let close = () => {};
  render(createElement(Host, { onClose, nested, register: (fn) => (close = fn) }));

  return { onClose, close: () => act(() => close()) };
}

function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

describe('useCloseAfterNestedModals', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 2, 12, 0, 0, 0));
    jest.mocked(reportModalEvent).mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('closes at once when nothing nested is presented', () => {
    const { onClose, close } = setup('absent');

    close();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('takes the nested modals down first and closes once they have left', () => {
    const { onClose, close } = setup('visible');
    expect(screen.queryByTestId('nested')).not.toBeNull();

    close();
    expect(screen.queryByTestId('nested')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    advance(NESTED_MODAL_SETTLE_MS - 1);
    expect(onClose).not.toHaveBeenCalled();

    advance(NESTED_MODAL_POLL_MS + 1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('reports giving up when a nested modal is still presented after the maximum hold', () => {
    setCurrentRoute(['app', '(tabs)', 'nutrition', 'food']);
    let closer: ReturnType<typeof useCloseAfterNestedModals> | undefined;
    const onClose = jest.fn();

    function StuckHost() {
      closer = useCloseAfterNestedModals(onClose);

      return null;
    }

    render(createElement(StuckHost));
    act(() => {
      closer?.tracker.enter();
    });
    act(() => closer?.closeAfterNested());

    advance(NESTED_MODAL_MAX_HOLD_MS * 3);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(reportModalEvent).toHaveBeenCalledTimes(1);
    expect(reportModalEvent).toHaveBeenCalledWith(
      'ios-modal-hold-expired',
      'nested-still-presented',
      { stillPresented: '1', route: 'app/(tabs)/nutrition/food' }
    );
  });

  it('reports nothing when the nested modals leave in time', () => {
    const { onClose, close } = setup('visible');

    close();
    advance(NESTED_MODAL_MAX_HOLD_MS * 3);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(reportModalEvent).not.toHaveBeenCalled();
  });

  it('still tells the host modal around the scope about the nested modals', () => {
    const onClose = jest.fn();
    const { rerender } = render(createElement(Host, { onClose, nested: 'visible' }));

    rerender(createElement(Host, { onClose, nested: 'absent', hostVisible: false }));

    expect(screen.getByTestId('host').textContent).toBe('true');
  });
});
