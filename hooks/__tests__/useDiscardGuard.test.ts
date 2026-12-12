/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useDiscardGuard } from '@/hooks/useDiscardGuard';

describe('useDiscardGuard', () => {
  it('closes at once while nothing changed', () => {
    const onDiscard = jest.fn();
    const { result } = renderHook(() =>
      useDiscardGuard({ visible: true, isDirty: false, onDiscard })
    );

    act(() => result.current.requestClose());

    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(result.current.confirmationProps.visible).toBe(false);
  });

  it('asks first once something changed and discards only on confirm', () => {
    const onDiscard = jest.fn();
    const { result } = renderHook(() =>
      useDiscardGuard({ visible: true, isDirty: true, onDiscard })
    );

    act(() => result.current.requestClose());

    expect(onDiscard).not.toHaveBeenCalled();
    expect(result.current.confirmationProps.visible).toBe(true);

    act(() => result.current.confirmationProps.onConfirm());

    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('keeps the form open when the person keeps editing', () => {
    const onDiscard = jest.fn();
    const { result } = renderHook(() =>
      useDiscardGuard({ visible: true, isDirty: true, onDiscard })
    );

    act(() => result.current.requestClose());
    act(() => result.current.confirmationProps.onClose());

    expect(result.current.confirmationProps.visible).toBe(false);
    expect(onDiscard).not.toHaveBeenCalled();
  });

  it('forgets a pending question when the form closes', () => {
    const onDiscard = jest.fn();
    const { result, rerender } = renderHook(
      ({ visible }) => useDiscardGuard({ visible, isDirty: true, onDiscard }),
      { initialProps: { visible: true } }
    );

    act(() => result.current.requestClose());
    rerender({ visible: false });

    expect(result.current.confirmationProps.visible).toBe(false);
  });
});
