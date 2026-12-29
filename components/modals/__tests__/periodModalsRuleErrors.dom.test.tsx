/**
 * @jest-environment jsdom
 */

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { EditPeriodModal } from '@/components/modals/EditPeriodModal';
import { PeriodLogModal } from '@/components/modals/PeriodLogModal';
import type { CyclePeriodDto } from '@/utils/cycle/types';
import { handleError } from '@/utils/handleError';
import { PeriodRuleViolation } from '@/utils/cycle/periodRules';

const mockCycle = {
  startPeriod: jest.fn(),
  endPeriod: jest.fn(),
  addPastPeriod: jest.fn(),
  updatePeriod: jest.fn(),
  removePeriod: jest.fn(),
  restorePeriod: jest.fn(),
  activePeriod: null,
  config: { fallbackCycleLength: 28, fallbackPeriodDuration: 5 },
};

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/lang/lang', () => ({ language: 'en-US', changeLanguage: jest.fn() }));
jest.mock('@/hooks/useMenstrualCycle', () => ({ useMenstrualCycle: () => mockCycle }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { background: { card: '#111' }, accent: { primary: '#0f0' } } }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/cycle/PeriodEndChoice', () => ({ PeriodEndChoice: () => null }));
jest.mock('platework/src/components/TextButton', () => ({ TextButton: () => null }));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/modals/CenteredModal', () => ({
  CenteredModal: ({
    children,
    footer,
    visible,
  }: {
    children: ReactNode;
    footer: ReactNode;
    visible: boolean;
  }) =>
    visible ? (
      <div>
        {children}
        <div data-testid="footer">{footer}</div>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({
  DatePickerModal: ({
    visible,
    onDateSelect,
  }: {
    visible: boolean;
    onDateSelect: (date: Date) => void;
  }) =>
    visible ? (
      <button type="button" onClick={() => onDateSelect(new Date(2026, 10, 25))}>
        pick-another-day
      </button>
    ) : null,
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children: ReactNode }) => <>{children}</>,
  useCloseAfterNestedModals: (onClose: () => void) => ({ closeAfterNested: onClose }),
}));

const period: CyclePeriodDto = {
  id: 'p1',
  cycleId: 'c1',
  startDate: new Date(2026, 10, 19).getTime(),
  endDate: new Date(2026, 10, 23).getTime(),
  endKind: 'logged',
  timezone: '+01:00',
  excludedFromStats: false,
  note: '',
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('PeriodLogModal', () => {
  it('shows an overlap beside the buttons instead of as a snackbar or a report', async () => {
    mockCycle.addPastPeriod.mockRejectedValue(
      new PeriodRuleViolation('period_log_overlaps_existing')
    );
    const onClose = jest.fn();
    render(<PeriodLogModal visible mode="past" onClose={onClose} />);

    fireEvent.click(screen.getByText('cycle.periodLog.save'));

    await waitFor(() => expect(screen.getByText('cycle.errors.overlap')).toBeTruthy());
    expect(screen.getByTestId('footer').textContent).toContain('cycle.errors.overlap');
    expect(handleError).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('clears the message once the date is changed', async () => {
    mockCycle.addPastPeriod.mockRejectedValue(
      new PeriodRuleViolation('period_log_overlaps_existing')
    );
    render(<PeriodLogModal visible mode="past" onClose={jest.fn()} />);

    fireEvent.click(screen.getByText('cycle.periodLog.save'));
    await waitFor(() => expect(screen.getByText('cycle.errors.overlap')).toBeTruthy());

    fireEvent.click(screen.getByText('cycle.periodLog.startDateLabel'));
    fireEvent.click(screen.getByText('pick-another-day'));

    expect(screen.queryByText('cycle.errors.overlap')).toBeNull();
  });

  it('still reports a failure nobody can fix by choosing another date', async () => {
    const failure = new Error('database is locked');
    mockCycle.addPastPeriod.mockRejectedValue(failure);
    render(<PeriodLogModal visible mode="past" onClose={jest.fn()} />);

    fireEvent.click(screen.getByText('cycle.periodLog.save'));

    await waitFor(() => expect(handleError).toHaveBeenCalledTimes(1));
    expect(handleError).toHaveBeenCalledWith(
      failure,
      'PeriodLogModal.handleSave',
      expect.objectContaining({ snackbarMessage: 'errors.somethingWentWrong' })
    );
    expect(screen.queryByText('errors.somethingWentWrong')).toBeNull();
  });

  it('closes after a successful save', async () => {
    mockCycle.addPastPeriod.mockResolvedValue(undefined);
    const onClose = jest.fn();
    render(<PeriodLogModal visible mode="past" onClose={onClose} />);

    fireEvent.click(screen.getByText('cycle.periodLog.save'));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });
});

describe('EditPeriodModal', () => {
  it('uses the selected dates from the first render and keeps the overlap error across a frame', async () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 23, 12));
    try {
      mockCycle.updatePeriod.mockRejectedValue(
        new PeriodRuleViolation('period_log_overlaps_existing')
      );
      const onClose = jest.fn();
      render(<EditPeriodModal visible period={period} isLatest onClose={onClose} />);

      // Save before the first animation frame. A delayed form reset used to
      // save today's date instead of the selected period and erase this error.
      await act(async () => {
        fireEvent.click(screen.getByText('cycle.periodLog.save'));
      });
      expect(screen.getByText('cycle.errors.overlap')).toBeTruthy();

      act(() => jest.advanceTimersByTime(20));

      expect(screen.getByTestId('footer').textContent).toContain('cycle.errors.overlap');
      expect(mockCycle.updatePeriod).toHaveBeenCalledWith(period.id, {
        startDate: period.startDate,
        endDate: period.endDate,
        endKind: period.endKind,
      });
      expect(onClose).not.toHaveBeenCalled();
      expect(handleError).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('preserves edits on equivalent period props and resets them when reopened', async () => {
    mockCycle.updatePeriod.mockResolvedValue(undefined);
    const onClose = jest.fn();
    const modal = render(<EditPeriodModal visible period={period} isLatest onClose={onClose} />);

    fireEvent.click(screen.getByText('cycle.periodLog.startDateLabel'));
    fireEvent.click(screen.getByText('pick-another-day'));
    modal.rerender(<EditPeriodModal visible period={{ ...period }} isLatest onClose={onClose} />);

    await act(async () => {
      fireEvent.click(screen.getByText('cycle.periodLog.save'));
    });
    const editedStart = new Date(2026, 10, 25).getTime();
    expect(mockCycle.updatePeriod).toHaveBeenLastCalledWith(period.id, {
      startDate: editedStart,
      endDate: editedStart,
      endKind: 'logged',
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

    modal.rerender(<EditPeriodModal visible={false} period={period} isLatest onClose={onClose} />);
    modal.rerender(<EditPeriodModal visible period={period} isLatest onClose={onClose} />);
    await act(async () => {
      fireEvent.click(screen.getByText('cycle.periodLog.save'));
    });

    expect(mockCycle.updatePeriod).toHaveBeenLastCalledWith(period.id, {
      startDate: period.startDate,
      endDate: period.endDate,
      endKind: period.endKind,
    });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
  });

  it('shows an overlap beside the buttons and keeps the sheet open', async () => {
    mockCycle.updatePeriod.mockRejectedValue(
      new PeriodRuleViolation('period_log_overlaps_existing')
    );
    const onClose = jest.fn();
    render(<EditPeriodModal visible period={period} isLatest onClose={onClose} />);

    fireEvent.click(screen.getByText('cycle.periodLog.save'));

    await waitFor(() => expect(screen.getByText('cycle.errors.overlap')).toBeTruthy());
    expect(handleError).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('names the end-before-start rule too', async () => {
    mockCycle.updatePeriod.mockRejectedValue(new PeriodRuleViolation('period_end_before_start'));
    render(<EditPeriodModal visible period={period} isLatest onClose={jest.fn()} />);

    fireEvent.click(screen.getByText('cycle.periodLog.save'));

    await waitFor(() => expect(screen.getByText('cycle.errors.endBeforeStart')).toBeTruthy());
  });
});
