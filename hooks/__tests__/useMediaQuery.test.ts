/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useMediaQuery } from '@/hooks/useMediaQuery';

type FakeList = {
  matches: boolean;
  addEventListener: jest.Mock;
  removeEventListener: jest.Mock;
  listeners: Set<() => void>;
};

const lists = new Map<string, FakeList>();

function installMatchMedia(initial: Record<string, boolean>) {
  const matchMedia = jest.fn((query: string) => {
    let list = lists.get(query);
    if (!list) {
      const created: FakeList = {
        matches: initial[query] ?? false,
        listeners: new Set<() => void>(),
        addEventListener: jest.fn((_type: string, cb: () => void) => {
          created.listeners.add(cb);
        }),
        removeEventListener: jest.fn((_type: string, cb: () => void) => {
          created.listeners.delete(cb);
        }),
      };
      lists.set(query, created);
      list = created;
    }
    return list;
  });
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: matchMedia,
  });
  return matchMedia;
}

function flip(query: string, matches: boolean) {
  const list = lists.get(query);
  if (!list) {
    throw new Error(`no media query list for ${query}`);
  }
  list.matches = matches;
  list.listeners.forEach((cb) => cb());
}

describe('useMediaQuery', () => {
  const original = window.matchMedia;

  beforeEach(() => {
    lists.clear();
  });

  afterEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: original,
    });
  });

  it('returns the current match state', () => {
    installMatchMedia({ '(min-width: 100px)': true });

    const { result } = renderHook(() => useMediaQuery('(min-width: 100px)'));

    expect(result.current).toBe(true);
  });

  it('re-renders with the new value after a change event', () => {
    installMatchMedia({ '(min-width: 200px)': false });

    const { result } = renderHook(() => useMediaQuery('(min-width: 200px)'));
    expect(result.current).toBe(false);

    act(() => {
      flip('(min-width: 200px)', true);
    });

    expect(result.current).toBe(true);
  });

  it('removes its listener on unmount', () => {
    installMatchMedia({ '(min-width: 300px)': false });

    const { unmount } = renderHook(() => useMediaQuery('(min-width: 300px)'));
    const list = lists.get('(min-width: 300px)');
    expect(list?.listeners.size).toBe(1);

    unmount();

    expect(list?.removeEventListener).toHaveBeenCalled();
    expect(list?.listeners.size).toBe(0);
  });

  it('returns false when window.matchMedia is undefined', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: undefined,
    });

    const { result } = renderHook(() => useMediaQuery('(min-width: 400px)'));

    expect(result.current).toBe(false);
  });
});
