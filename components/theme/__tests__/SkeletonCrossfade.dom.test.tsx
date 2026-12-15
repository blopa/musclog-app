import { act, render } from '@testing-library/react';
import { useEffect } from 'react';

import { SKELETON_CROSSFADE_MS, SkeletonCrossfade } from '@/components/theme/SkeletonCrossfade';

let mounts = 0;

function Probe() {
  useEffect(() => {
    mounts += 1;
  }, []);

  return <div data-testid="content" />;
}

function skeleton() {
  return <div data-testid="skeleton" />;
}

function snapshotHas(testId: string) {
  return document.body.querySelector(`[data-testid="${testId}"]`) !== null;
}

describe('SkeletonCrossfade', () => {
  beforeEach(() => {
    mounts = 0;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders only the skeleton while loading and never mounts the children', () => {
    const { getByTestId, queryByTestId } = render(
      <SkeletonCrossfade isLoading skeleton={skeleton()}>
        <Probe />
      </SkeletonCrossfade>
    );

    expect(getByTestId('skeleton')).toBeTruthy();
    expect(queryByTestId('content')).toBeNull();
    expect(mounts).toBe(0);
  });

  it('renders only the content when mounted already loaded', () => {
    const { getByTestId, queryByTestId } = render(
      <SkeletonCrossfade isLoading={false} skeleton={skeleton()}>
        <div data-testid="content" />
      </SkeletonCrossfade>
    );

    expect(getByTestId('content')).toBeTruthy();
    expect(queryByTestId('skeleton')).toBeNull();
  });

  it('keeps both in the document through the hand-off and removes the skeleton afterwards', () => {
    const { getByTestId, queryByTestId, rerender } = render(
      <SkeletonCrossfade isLoading skeleton={skeleton()}>
        <div data-testid="content" />
      </SkeletonCrossfade>
    );

    rerender(
      <SkeletonCrossfade isLoading={false} skeleton={skeleton()}>
        <div data-testid="content" />
      </SkeletonCrossfade>
    );

    expect(getByTestId('skeleton')).toBeTruthy();
    expect(getByTestId('content')).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(SKELETON_CROSSFADE_MS);
    });

    expect(queryByTestId('skeleton')).toBeNull();
    expect(getByTestId('content')).toBeTruthy();
  });

  it('does not remount the content when the hand-off ends', () => {
    const element = (isLoading: boolean) => (
      <SkeletonCrossfade isLoading={isLoading} skeleton={skeleton()}>
        <Probe />
      </SkeletonCrossfade>
    );
    const { rerender } = render(element(true));

    rerender(element(false));
    act(() => {
      jest.advanceTimersByTime(SKELETON_CROSSFADE_MS);
    });

    expect(mounts).toBe(1);
  });

  it('shows the skeleton and hides the content at once when loading again', () => {
    const element = (isLoading: boolean) => (
      <SkeletonCrossfade isLoading={isLoading} skeleton={skeleton()}>
        <div data-testid="content" />
      </SkeletonCrossfade>
    );
    const { getByTestId, queryByTestId, rerender } = render(element(false));

    rerender(element(true));

    expect(getByTestId('skeleton')).toBeTruthy();
    expect(queryByTestId('content')).toBeNull();
  });

  it('handles loading again in the middle of a hand-off', () => {
    const element = (isLoading: boolean) => (
      <SkeletonCrossfade isLoading={isLoading} skeleton={skeleton()}>
        <div data-testid="content" />
      </SkeletonCrossfade>
    );
    const { getByTestId, queryByTestId, rerender } = render(element(true));

    rerender(element(false));
    act(() => {
      jest.advanceTimersByTime(Math.floor(SKELETON_CROSSFADE_MS / 2));
    });

    rerender(element(true));

    expect(getByTestId('skeleton')).toBeTruthy();
    expect(queryByTestId('content')).toBeNull();

    act(() => {
      jest.advanceTimersByTime(SKELETON_CROSSFADE_MS);
    });

    expect(getByTestId('skeleton')).toBeTruthy();
    expect(queryByTestId('content')).toBeNull();

    rerender(element(false));
    act(() => {
      jest.advanceTimersByTime(SKELETON_CROSSFADE_MS);
    });

    expect(queryByTestId('skeleton')).toBeNull();
    expect(getByTestId('content')).toBeTruthy();
  });

  it('never leaves a blank frame between loading and loaded', () => {
    const element = (isLoading: boolean) => (
      <SkeletonCrossfade isLoading={isLoading} skeleton={skeleton()}>
        <div data-testid="content" />
      </SkeletonCrossfade>
    );
    const { rerender } = render(element(true));
    const steps: boolean[] = [];

    const record = () => {
      steps.push(snapshotHas('skeleton') || snapshotHas('content'));
    };

    record();
    rerender(element(false));
    record();
    act(() => {
      jest.advanceTimersByTime(SKELETON_CROSSFADE_MS);
    });
    record();
    rerender(element(true));
    record();
    rerender(element(false));
    record();
    act(() => {
      jest.advanceTimersByTime(SKELETON_CROSSFADE_MS);
    });
    record();

    expect(steps.every(Boolean)).toBe(true);
    expect(steps).toHaveLength(6);
  });
});
