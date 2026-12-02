import { act, render, screen } from '@testing-library/react';
import { createElement } from 'react';

import {
  NestedModalContext,
  NestedModalScope,
  useCloseAfterNestedModals,
  useNestedModalGuard,
} from '@/hooks/useNestedModalGuard';
import { NESTED_MODAL_POLL_MS, NESTED_MODAL_SETTLE_MS } from '@/utils/nestedModals';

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

  it('still tells the host modal around the scope about the nested modals', () => {
    const onClose = jest.fn();
    const { rerender } = render(createElement(Host, { onClose, nested: 'visible' }));

    rerender(createElement(Host, { onClose, nested: 'absent', hostVisible: false }));

    expect(screen.getByTestId('host').textContent).toBe('true');
  });
});
