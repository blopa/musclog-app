import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import {
  MODAL_PRESENTATION_TIMEOUT_MS,
  useModalPresentationWatchdog,
} from '@/hooks/useModalPresentationWatchdog';
import { NestedModalContext } from '@/hooks/useNestedModalGuard';
import { cancelOrphanCheck, scheduleOrphanCheck } from '@/services/modalOrphanGuard';
import { setCurrentRoute } from '@/utils/currentRoute';
import { reportModalEvent } from '@/utils/modalTelemetry';
import { createNestedModalTracker } from '@/utils/nestedModals';

jest.mock('@/services/modalOrphanGuard', () => ({
  cancelOrphanCheck: jest.fn(),
  scheduleOrphanCheck: jest.fn(),
}));
jest.mock('@/utils/sentry', () => ({ captureMessage: jest.fn() }));
jest.mock('@/utils/modalTelemetry', () => ({
  ...jest.requireActual('@/utils/modalTelemetry'),
  reportModalEvent: jest.fn(),
}));

let appState = 'active';

const setPlatform = (os: string) => {
  (Platform as { OS: string }).OS = os;
};

function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

function renderModal(presented: boolean, options: { parent?: boolean; onShow?: () => void } = {}) {
  const tracker = createNestedModalTracker();
  const wrapper = options.parent
    ? ({ children }: { children: ReactNode }) =>
        createElement(NestedModalContext.Provider, { value: tracker }, children)
    : undefined;

  return renderHook(
    (props: { presented: boolean }) =>
      useModalPresentationWatchdog(props.presented, options.onShow),
    { initialProps: { presented }, wrapper }
  );
}

describe('useModalPresentationWatchdog', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(reportModalEvent).mockClear();
    jest.mocked(cancelOrphanCheck).mockClear();
    jest.mocked(scheduleOrphanCheck).mockClear();
    jest.spyOn(AppState, 'currentState', 'get').mockImplementation(() => appState as never);
    appState = 'active';
    setPlatform('ios');
    setCurrentRoute(['app', '(tabs)', 'nutrition', 'food']);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    setPlatform('web');
  });

  it('reports nothing when the modal reports it was shown in time', () => {
    const onShow = jest.fn();
    const { result } = renderModal(true, { onShow });

    advance(MODAL_PRESENTATION_TIMEOUT_MS - 1);
    act(() => result.current());
    advance(MODAL_PRESENTATION_TIMEOUT_MS * 2);

    expect(onShow).toHaveBeenCalledTimes(1);
    expect(reportModalEvent).not.toHaveBeenCalled();
  });

  it('reports a presentation that never completed, alone when no other modal is up', () => {
    renderModal(true);

    advance(MODAL_PRESENTATION_TIMEOUT_MS);

    expect(reportModalEvent).toHaveBeenCalledTimes(1);
    expect(reportModalEvent).toHaveBeenCalledWith('ios-modal-not-presented', 'alone', {
      nested: 'false',
      others: '0',
      route: 'app/(tabs)/nutrition/food',
    });
  });

  it('reports nothing when the modal is hidden before the timeout', () => {
    const { rerender } = renderModal(true);

    advance(MODAL_PRESENTATION_TIMEOUT_MS - 1);
    rerender({ presented: false });
    advance(MODAL_PRESENTATION_TIMEOUT_MS * 2);

    expect(reportModalEvent).not.toHaveBeenCalled();
  });

  it('never arms for a modal that is not presented', () => {
    renderModal(false);

    advance(MODAL_PRESENTATION_TIMEOUT_MS * 2);

    expect(reportModalEvent).not.toHaveBeenCalled();
  });

  it('says beside-another when a modal is dropped while another modal is presented', () => {
    const first = renderModal(true);
    renderModal(true);
    act(() => first.result.current());

    advance(MODAL_PRESENTATION_TIMEOUT_MS);

    expect(reportModalEvent).toHaveBeenCalledTimes(1);
    expect(reportModalEvent).toHaveBeenCalledWith(
      'ios-modal-not-presented',
      'beside-another',
      expect.objectContaining({ nested: 'false', others: '1' })
    );
  });

  it('says inside-another for a modal rendered inside another modal', () => {
    const outer = renderModal(true);
    renderModal(true, { parent: true });
    act(() => outer.result.current());

    advance(MODAL_PRESENTATION_TIMEOUT_MS);

    expect(reportModalEvent).toHaveBeenCalledWith(
      'ios-modal-not-presented',
      'inside-another',
      expect.objectContaining({ nested: 'true', others: '1' })
    );
  });

  it('stops counting a modal once it is gone', () => {
    const gone = renderModal(true);
    gone.unmount();
    renderModal(true);

    advance(MODAL_PRESENTATION_TIMEOUT_MS);

    expect(reportModalEvent).toHaveBeenCalledWith(
      'ios-modal-not-presented',
      'alone',
      expect.objectContaining({ others: '0' })
    );
  });

  it('waits while the app is not in the foreground', () => {
    appState = 'background';
    renderModal(true);

    advance(MODAL_PRESENTATION_TIMEOUT_MS * 3);
    expect(reportModalEvent).not.toHaveBeenCalled();

    appState = 'active';
    advance(MODAL_PRESENTATION_TIMEOUT_MS);

    expect(reportModalEvent).toHaveBeenCalledTimes(1);
  });

  it('watches every new presentation of the same modal', () => {
    const { result, rerender } = renderModal(true);

    act(() => result.current());
    rerender({ presented: false });
    rerender({ presented: true });
    advance(MODAL_PRESENTATION_TIMEOUT_MS);

    expect(reportModalEvent).toHaveBeenCalledTimes(1);
  });

  it('does nothing outside iOS', () => {
    setPlatform('android');
    renderModal(true);

    advance(MODAL_PRESENTATION_TIMEOUT_MS * 2);

    expect(reportModalEvent).not.toHaveBeenCalled();
  });
  it('asks for an orphan check once the last presented modal is gone', () => {
    const modal = renderModal(true);
    expect(scheduleOrphanCheck).not.toHaveBeenCalled();

    modal.rerender({ presented: false });

    expect(scheduleOrphanCheck).toHaveBeenCalledTimes(1);
  });

  it('waits for the other presented modals before asking', () => {
    const first = renderModal(true);
    const second = renderModal(true);

    first.unmount();
    expect(scheduleOrphanCheck).not.toHaveBeenCalled();

    second.unmount();
    expect(scheduleOrphanCheck).toHaveBeenCalledTimes(1);
  });

  it('cancels a waiting orphan check when a modal is presented', () => {
    renderModal(false);
    expect(cancelOrphanCheck).not.toHaveBeenCalled();

    renderModal(true);
    expect(cancelOrphanCheck).toHaveBeenCalledTimes(1);
  });

  it('never asks for an orphan check outside iOS', () => {
    setPlatform('android');
    renderModal(true).unmount();

    expect(scheduleOrphanCheck).not.toHaveBeenCalled();
    expect(cancelOrphanCheck).not.toHaveBeenCalled();
  });
});
