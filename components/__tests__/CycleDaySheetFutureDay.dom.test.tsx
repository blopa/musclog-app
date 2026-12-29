/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { CycleDaySheet } from '@/components/cycle/CycleDaySheet';
import { localDayStartMs } from '@/utils/calendarDate';
import { blankDayLog } from '@/utils/cycle/dayLog';

const mockCycle = {
  dayLogs: [] as ReturnType<typeof blankDayLog>[],
  moods: [] as { date: number; value: number }[],
  moodsLoading: false,
  moodsError: false,
  saveDayLog: jest.fn(),
  guidance: { hidePeriodActions: false },
  config: { fallbackCycleLength: 28, fallbackPeriodDuration: 5 },
};

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/lang/lang', () => ({ language: 'en-US', changeLanguage: jest.fn() }));
jest.mock('@/hooks/useMenstrualCycle', () => ({ useMenstrualCycle: () => mockCycle }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ cycleQuickLogRaw: '', units: 'metric' }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatDecimal: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useStartPeriodPrompt', () => ({ useStartPeriodPrompt: () => jest.fn() }));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children: ReactNode }) => <>{children}</>,
  useCloseAfterNestedModals: (onClose: () => void) => ({ closeAfterNested: onClose }),
}));
jest.mock('platework/src/components/ChipScroller', () => ({
  ChipScroller: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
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
        <div>{footer}</div>
      </div>
    ) : null,
}));
jest.mock('@/components/cards/MoodSelectorCard', () => ({
  MoodSelectorCard: () => <div>mood-selector</div>,
}));
jest.mock('@/components/cycle/CycleObservationInputs', () => ({
  CycleObservationInputs: () => null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/Chip', () => ({
  Chip: ({ label }: { label: string }) => <span>{label}</span>,
}));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/TextInput', () => ({ TextInput: () => null }));

const tomorrow = () => localDayStartMs(new Date(Date.now() + 36 * 3600_000));
const today = () => localDayStartMs(new Date());

beforeEach(() => {
  mockCycle.dayLogs = [];
  mockCycle.moods = [];
});

describe('CycleDaySheet on a day that has not started', () => {
  it('explains that it cannot be logged, with no form to fill in', () => {
    const onClose = jest.fn();
    render(<CycleDaySheet visible day={tomorrow()} onClose={onClose} />);

    expect(screen.getByText('cycle.errors.futureDay')).toBeTruthy();
    expect(screen.queryByText('cycle.daySheet.save')).toBeNull();
    expect(screen.queryByText('cycle.daySheet.noSymptoms')).toBeNull();

    fireEvent.click(screen.getByText('common.close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('offers to clear a record that was saved there before', () => {
    mockCycle.dayLogs = [{ ...blankDayLog(tomorrow()), id: 'd1', timezone: '', pain: 4 }];
    render(<CycleDaySheet visible day={tomorrow()} onClose={jest.fn()} />);

    expect(screen.getByText('cycle.personalize.clearDayAndMood')).toBeTruthy();
  });

  it('offers no clear button when nothing is stored there', () => {
    render(<CycleDaySheet visible day={tomorrow()} onClose={jest.fn()} />);

    expect(screen.queryByText('cycle.personalize.clearDayAndMood')).toBeNull();
  });

  it('keeps the full log form for today', () => {
    render(<CycleDaySheet visible day={today()} onClose={jest.fn()} />);

    expect(screen.getByText('cycle.daySheet.save')).toBeTruthy();
    expect(screen.getByText('cycle.daySheet.noSymptoms')).toBeTruthy();
    expect(screen.queryByText('cycle.errors.futureDay')).toBeNull();
  });
});
