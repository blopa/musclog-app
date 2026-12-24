import { act, cleanup, render, screen } from '@testing-library/react';

import { BootProgressBar } from '@/components/BootProgressBar';
import {
  advanceBootProgressStep,
  finishBootProgress,
  startBootProgress,
} from '@/utils/bootProgress';

jest.mock('react-native-safe-area-context', () => ({ initialWindowMetrics: null }));
jest.mock('@/hooks/useBootColors', () => ({
  useBootColors: () => ({
    textTertiary: '#888888',
    surfaceAccent: '#112233',
    brandPrimary: '#00ff88',
  }),
}));
jest.mock('@/lang/lang', () => ({
  language: 'en-US',
  t: (key: string) => key,
}));

const WARNING = 'common.bootMayTakeMinutes';

function advance(ms: number) {
  act(() => jest.advanceTimersByTime(ms));
}

describe('BootProgressBar', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    finishBootProgress();
  });

  afterEach(() => {
    cleanup();
    finishBootProgress();
    jest.useRealTimers();
  });

  it('never draws the warning or progress for a boot that finishes before 200 ms', () => {
    const { container } = render(<BootProgressBar />);

    act(() => startBootProgress([1]));
    expect(container.firstChild).toBeNull();
    advance(199);
    expect(container.firstChild).toBeNull();

    act(() => finishBootProgress());
    advance(1_000);
    expect(container.firstChild).toBeNull();
  });

  it('shows both the warning and live progress at 200 ms without restarting the delay on a step', () => {
    render(<BootProgressBar />);

    act(() => startBootProgress([1, 1]));
    advance(100);
    act(() => advanceBootProgressStep());
    advance(99);
    expect(screen.queryByText(WARNING)).toBeNull();

    advance(1);
    expect(screen.getByText(WARNING)).toBeTruthy();
    expect(screen.getByText(/^[5-9][0-9]%$/)).toBeTruthy();

    act(() => finishBootProgress());
    expect(screen.queryByText(WARNING)).toBeNull();
  });

  it('counts from the start of boot, not from the time the splash mounts or remounts', () => {
    startBootProgress([1]);
    advance(150);

    const splash = render(<BootProgressBar />);
    expect(screen.queryByText(WARNING)).toBeNull();
    splash.unmount();

    advance(50);
    render(<BootProgressBar />);
    expect(screen.getByText(WARNING)).toBeTruthy();
  });

  it('cancels the old reveal when another boot starts', () => {
    render(<BootProgressBar />);

    act(() => startBootProgress([1]));
    advance(150);
    act(() => {
      finishBootProgress();
      startBootProgress([1]);
    });
    advance(50);
    expect(screen.queryByText(WARNING)).toBeNull();

    advance(150);
    expect(screen.getByText(WARNING)).toBeTruthy();
    act(() => startBootProgress([1]));
    expect(screen.queryByText(WARNING)).toBeNull();

    advance(199);
    expect(screen.queryByText(WARNING)).toBeNull();
    advance(1);
    expect(screen.getByText(WARNING)).toBeTruthy();
  });

  it('cancels a pending reveal when boot is reset to no steps', () => {
    render(<BootProgressBar />);
    act(() => startBootProgress([1]));
    advance(100);
    act(() => startBootProgress([]));
    advance(1_000);
    expect(screen.queryByText(WARNING)).toBeNull();
  });
});
