/**
 * @jest-environment jsdom
 */

import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';

import { Modal } from '@/components/theme/Modal.web';

const mockHostElement = document.createElement('div');
document.body.appendChild(mockHostElement);

jest.mock('react-native', () => {
  const { createElement } = jest.requireActual('react');
  return {
    Platform: { OS: 'web', select: (obj: Record<string, unknown>) => obj.web ?? obj.default },
    Appearance: {
      getColorScheme: () => 'light',
      addChangeListener: () => ({ remove: jest.fn() }),
    },
    Modal: ({ children }: { children: ReactNode }) =>
      createElement('div', { 'data-testid': 'rn-modal' }, children),
    View: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  };
});

jest.mock('@/components/SnackbarHost', () => ({ SnackbarHost: () => null }));

jest.mock('@/context/WebModalShellContext', () => ({
  useWebModalShellHost: () => mockHostElement,
}));

jest.mock('@/utils/webPhoneFrame', () => ({
  useWebDesktopPhoneFrame: () => true,
}));

describe('Modal.web shell portal', () => {
  it('fires onShow only when transitioning to visible, not on re-renders with a new callback', () => {
    const firstOnShow = jest.fn();
    const secondOnShow = jest.fn();

    const { rerender } = render(
      <Modal visible={false} onShow={firstOnShow}>
        <span>content</span>
      </Modal>
    );
    expect(firstOnShow).not.toHaveBeenCalled();

    rerender(
      <Modal visible={true} onShow={firstOnShow}>
        <span>content</span>
      </Modal>
    );
    expect(firstOnShow).toHaveBeenCalledTimes(1);

    rerender(
      <Modal visible={true} onShow={secondOnShow}>
        <span>updated</span>
      </Modal>
    );
    expect(firstOnShow).toHaveBeenCalledTimes(1);
    expect(secondOnShow).not.toHaveBeenCalled();

    rerender(
      <Modal visible={false} onShow={secondOnShow}>
        <span>hidden</span>
      </Modal>
    );
    rerender(
      <Modal visible={true} onShow={secondOnShow}>
        <span>reopened</span>
      </Modal>
    );
    expect(secondOnShow).toHaveBeenCalledTimes(1);
  });

  it('dispatches Escape only to the topmost open shell-portal modal', () => {
    const closeBottomInitial = jest.fn();
    const closeBottomUpdated = jest.fn();
    const closeTop = jest.fn();

    const { rerender } = render(
      <>
        <Modal visible={true} onRequestClose={closeBottomInitial}>
          <span>bottom</span>
        </Modal>
        <Modal visible={true} onRequestClose={closeTop}>
          <span>top</span>
        </Modal>
      </>
    );

    // Re-rendering bottom modal with a new callback must not move it above top.
    rerender(
      <>
        <Modal visible={true} onRequestClose={closeBottomUpdated}>
          <span>bottom-rerendered</span>
        </Modal>
        <Modal visible={true} onRequestClose={closeTop}>
          <span>top</span>
        </Modal>
      </>
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(closeTop).toHaveBeenCalledTimes(1);
    expect(closeBottomInitial).not.toHaveBeenCalled();
    expect(closeBottomUpdated).not.toHaveBeenCalled();

    // Once top closes, Escape closes the updated bottom modal.
    rerender(
      <>
        <Modal visible={true} onRequestClose={closeBottomUpdated}>
          <span>bottom-rerendered</span>
        </Modal>
        <Modal visible={false} onRequestClose={closeTop}>
          <span>top</span>
        </Modal>
      </>
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(closeTop).toHaveBeenCalledTimes(1);
    expect(closeBottomUpdated).toHaveBeenCalledTimes(1);
  });
});
