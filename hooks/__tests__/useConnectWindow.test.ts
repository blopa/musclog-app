import { act, renderHook } from '@testing-library/react';

import { useCloudAccount } from '@/hooks/useCloudAccount';
import { useConnectWindow } from '@/hooks/useConnectWindow';
import type { CloudAccount } from '@/utils/cloud/apiContract';

jest.mock('@/hooks/useCloudAccount', () => ({ useCloudAccount: jest.fn() }));

const account = (...connectedAt: number[]) =>
  ({
    assistants: connectedAt.map((at) => ({ id: 'claude', connected_at: at })),
  }) as CloudAccount;

const pollsEvery = () => {
  const polling = jest.mocked(useCloudAccount).mock.calls.filter(([, pollMs]) => pollMs);
  const [enabled, pollMs] = polling.at(-1) ?? [false, false];

  return enabled ? pollMs : false;
};

function setUp() {
  let data = account(1);
  jest.mocked(useCloudAccount).mockImplementation(() => ({ data }) as never);

  const view = renderHook(({ visible }) => useConnectWindow(visible, true), {
    initialProps: { visible: true },
  });

  return {
    ...view,
    open: () => act(() => view.result.current.openConnect()),
    receive: (next: CloudAccount) => {
      data = next;
      view.rerender({ visible: true });
    },
  };
}

describe('useConnectWindow', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('asks again and again only while a new connection is awaited', () => {
    const { open, receive } = setUp();
    expect(pollsEvery()).toBe(false);

    open();
    receive(account(1));

    expect(pollsEvery()).toBe(5_000);
  });

  it('stops asking once an app has connected, also one that was connected before', () => {
    const { result, open, receive } = setUp();
    open();

    receive(account(2));

    expect(result.current.isConnectOpen).toBe(false);
    expect(pollsEvery()).toBe(false);
  });

  it('stays closed when the app that connected is removed again', () => {
    const { result, open, receive } = setUp();
    open();
    receive(account(1, 2));

    receive(account(1));

    expect(result.current.isConnectOpen).toBe(false);
  });

  it('closes after ten minutes', () => {
    const { result, open } = setUp();
    open();

    act(() => {
      jest.advanceTimersByTime(10 * 60_000 - 1);
    });
    expect(result.current.isConnectOpen).toBe(true);

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current.isConnectOpen).toBe(false);
  });

  it('is closed again after the screen was hidden', () => {
    const { result, open, rerender } = setUp();
    open();

    rerender({ visible: false });
    rerender({ visible: true });

    expect(result.current.isConnectOpen).toBe(false);
  });
});
