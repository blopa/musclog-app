import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { CalculationSourcesLink } from '@/components/health/CalculationSourcesLink';
import { Modal } from '@/components/theme/Modal';
import { HostModalVisibleContext } from '@/context/HostModalVisibleContext';

const mockSheetMount = jest.fn();
const mockSheetUnmount = jest.fn();

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => require('@/theme').THEMES['kinetic-scope'],
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/components/SnackbarHost', () => ({ SnackbarHost: () => null }));
jest.mock('@/components/lock/AppLockOverlay', () => ({ AppLockOverlay: () => null }));
jest.mock('@/components/FatalErrorOverlay', () => ({ FatalErrorOverlay: () => null }));
jest.mock('@/components/health/CalculationSourcesSheet', () => {
  const { createElement, useEffect } = jest.requireActual('react');

  return {
    CalculationSourcesSheet: ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
      useEffect(() => {
        mockSheetMount(visible);
        return () => mockSheetUnmount();
      }, [visible]);

      return visible
        ? createElement(
            'div',
            { 'data-testid': 'calculation-sources-sheet' },
            createElement(
              'button',
              { 'data-testid': 'close-sources-sheet', onClick: onClose },
              'close'
            )
          )
        : null;
    },
  };
});

function HostContextHarness({
  hostVisible,
  children,
}: {
  hostVisible: boolean;
  children: ReactNode;
}) {
  return (
    <HostModalVisibleContext.Provider value={hostVisible}>
      {children}
    </HostModalVisibleContext.Provider>
  );
}

describe('CalculationSourcesLink', () => {
  beforeEach(() => {
    mockSheetMount.mockClear();
    mockSheetUnmount.mockClear();
  });

  it('does not mount CalculationSourcesSheet before the link is pressed', () => {
    render(<CalculationSourcesLink />);

    expect(screen.queryByTestId('calculation-sources-sheet')).toBeNull();
    expect(mockSheetMount).not.toHaveBeenCalled();
  });

  it('mounts and opens CalculationSourcesSheet when pressed, and unmounts it on close', () => {
    render(<CalculationSourcesLink />);

    fireEvent.click(screen.getByTestId('calculation-sources-link'));

    expect(screen.getByTestId('calculation-sources-sheet')).toBeTruthy();
    expect(mockSheetMount).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByTestId('close-sources-sheet'));

    expect(screen.queryByTestId('calculation-sources-sheet')).toBeNull();
    expect(mockSheetUnmount).toHaveBeenCalledTimes(1);
  });

  it('resets and unmounts CalculationSourcesSheet when host Modal closes and does not reopen it', () => {
    const { rerender } = render(
      <Modal visible={true}>
        <CalculationSourcesLink />
      </Modal>
    );

    fireEvent.click(screen.getByTestId('calculation-sources-link'));
    expect(screen.getByTestId('calculation-sources-sheet')).toBeTruthy();
    expect(mockSheetMount).toHaveBeenCalledWith(true);

    rerender(
      <Modal visible={false}>
        <CalculationSourcesLink />
      </Modal>
    );
    expect(screen.queryByTestId('calculation-sources-sheet')).toBeNull();
    expect(mockSheetUnmount).toHaveBeenCalledTimes(1);

    rerender(
      <Modal visible={true}>
        <CalculationSourcesLink />
      </Modal>
    );
    expect(screen.queryByTestId('calculation-sources-sheet')).toBeNull();
    expect(mockSheetMount).toHaveBeenCalledTimes(1);
  });

  it('resets open state via HostModalVisibleContext even while the child stays mounted', () => {
    const { rerender } = render(
      <HostContextHarness hostVisible={true}>
        <CalculationSourcesLink />
      </HostContextHarness>
    );

    fireEvent.click(screen.getByTestId('calculation-sources-link'));
    expect(screen.getByTestId('calculation-sources-sheet')).toBeTruthy();

    rerender(
      <HostContextHarness hostVisible={false}>
        <CalculationSourcesLink />
      </HostContextHarness>
    );
    expect(screen.queryByTestId('calculation-sources-sheet')).toBeNull();
    expect(mockSheetUnmount).toHaveBeenCalledTimes(1);

    rerender(
      <HostContextHarness hostVisible={true}>
        <CalculationSourcesLink />
      </HostContextHarness>
    );
    expect(screen.queryByTestId('calculation-sources-sheet')).toBeNull();
    expect(mockSheetMount).toHaveBeenCalledTimes(1);
  });
});
