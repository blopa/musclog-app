import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';

import { useFormBaseline } from '@/hooks/useFormBaseline';

function setup(initialReady = true) {
  return renderHook(() => {
    const [name, setName] = useState('a');
    const [key, setKey] = useState(0);
    const [ready, setReady] = useState(initialReady);
    const dirty = useFormBaseline({ name }, { ready, resetKeys: [key] });

    return { dirty, setKey, setName, setReady };
  });
}

describe('useFormBaseline', () => {
  it('is not dirty at first', () => {
    expect(setup().result.current.dirty).toBe(false);
  });

  it('is dirty after a change and clean again after changing back', () => {
    const { result } = setup();

    act(() => result.current.setName('b'));
    expect(result.current.dirty).toBe(true);

    act(() => result.current.setName('a'));
    expect(result.current.dirty).toBe(false);
  });

  it('records the values again when a reset key changes', () => {
    const { result } = setup();

    act(() => result.current.setName('b'));
    act(() => result.current.setKey(1));
    expect(result.current.dirty).toBe(false);
  });

  it('is never dirty while not ready and records once ready', () => {
    const { result } = setup(false);

    act(() => result.current.setName('b'));
    expect(result.current.dirty).toBe(false);

    act(() => result.current.setReady(true));
    expect(result.current.dirty).toBe(false);

    act(() => result.current.setName('c'));
    expect(result.current.dirty).toBe(true);
  });
});
