/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { MoveCopyMealModal } from '@/components/modals/MoveCopyMealModal';
import { KEEP_MEAL_TYPES } from '@/database/models/mealTypeTarget';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useDateFnsLocale', () => ({ useDateFnsLocale: () => undefined }));
jest.mock('@/utils/flushLoadingPaint', () => ({ flushLoadingPaint: () => Promise.resolve() }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinPressable: ({ children, onPress }: { children: React.ReactNode; onPress: () => void }) => (
    <button onClick={onPress}>{children}</button>
  ),
  useSkinInk: () => undefined,
}));
jest.mock('platework/src/components/ScrollableChipRow', () => ({ ScrollableChipRow: () => null }));
jest.mock('platework/src/components/Slider', () => ({ Slider: () => null }));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    title,
    footer,
    children,
  }: {
    visible: boolean;
    title: string;
    footer: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <h1>{title}</h1>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/TimePickerInput', () => ({
  TimePickerInput: ({
    onPress,
    unset,
    unsetPlaceholder,
    showClearButton,
    onClear,
  }: {
    onPress: () => void;
    unset?: boolean;
    unsetPlaceholder?: string;
    showClearButton?: boolean;
    onClear?: () => void;
  }) => (
    <div
      data-testid="time-input"
      data-unset={String(Boolean(unset))}
      data-placeholder={unsetPlaceholder ?? ''}
    >
      <button onClick={onPress}>open-time</button>
      {showClearButton && !unset ? <button onClick={onClear}>clear-time</button> : null}
    </div>
  ),
}));
jest.mock('@/components/modals/TimePickerModal', () => ({
  TimePickerModal: ({ onTimeSelect }: { onTimeSelect: (time: Date) => void }) => (
    <button onClick={() => onTimeSelect(new Date(2000, 0, 15, 17, 45))}>pick-time</button>
  ),
}));

const SOURCE_DATE = new Date(2026, 6, 14, 10, 0);
const SOURCE_TIME = new Date(2000, 0, 15, 8, 30);
const CHOSEN_TIME = new Date(2000, 0, 15, 17, 45);

type ModalProps = Partial<React.ComponentProps<typeof MoveCopyMealModal>>;

function renderModal(props: ModalProps = {}) {
  const onConfirm = jest.fn().mockResolvedValue(undefined);
  const onClose = jest.fn();
  render(
    <MoveCopyMealModal
      visible
      onClose={onClose}
      onConfirm={onConfirm}
      mode="copy"
      sourceMealType="lunch"
      sourceDate={SOURCE_DATE}
      sourceTime={SOURCE_TIME}
      {...props}
    />
  );

  return { onConfirm, onClose };
}

async function confirm(onConfirm: jest.Mock) {
  fireEvent.click(screen.getByText('common.confirm'));
  await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));

  return onConfirm.mock.calls[0][0] as { targetTime?: Date; splitPercentage?: number };
}

describe('MoveCopyMealModal time of day', () => {
  it('shows the source time for a single entry and confirms without a new time', async () => {
    const { onConfirm, onClose } = renderModal({ keepEntryTimes: false });

    const input = screen.getByTestId('time-input');
    expect(input.getAttribute('data-unset')).toBe('false');
    expect(screen.queryByText('clear-time')).toBeNull();

    const draft = await confirm(onConfirm);
    expect(draft.targetTime).toBeUndefined();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps each entry time until one time is picked, then applies it and can clear it', async () => {
    const { onConfirm } = renderModal({ keepEntryTimes: true });

    const input = screen.getByTestId('time-input');
    expect(input.getAttribute('data-unset')).toBe('true');
    expect(input.getAttribute('data-placeholder')).toBe('food.actions.keepTheirTimes');
    expect(screen.queryByText('clear-time')).toBeNull();

    fireEvent.click(screen.getByText('open-time'));
    fireEvent.click(screen.getByText('pick-time'));

    expect(screen.getByTestId('time-input').getAttribute('data-unset')).toBe('false');
    fireEvent.click(screen.getByText('clear-time'));
    expect(screen.getByTestId('time-input').getAttribute('data-unset')).toBe('true');
    expect(screen.queryByText('clear-time')).toBeNull();
    expect((await confirm(onConfirm)).targetTime).toBeUndefined();
  });

  it('passes the picked time to every entry when it is confirmed', async () => {
    const { onConfirm } = renderModal({ keepEntryTimes: true, allowKeepMealTypes: true });

    fireEvent.click(screen.getByText('open-time'));
    fireEvent.click(screen.getByText('pick-time'));

    expect(screen.getByText('clear-time')).toBeTruthy();
    const draft = await confirm(onConfirm);
    expect(draft.targetTime).toEqual(CHOSEN_TIME);
    expect(draft.splitPercentage).toBeUndefined();
  });

  it('has no time field for a split and confirms its percentage', async () => {
    const { onConfirm } = renderModal({ mode: 'split', keepEntryTimes: true });

    expect(screen.queryByTestId('time-input')).toBeNull();

    const draft = await confirm(onConfirm);
    expect(draft.splitPercentage).toBe(50);
    expect(draft.targetTime).toBeUndefined();
  });

  it('sends the keep-meal-types target alongside the time', async () => {
    const { onConfirm } = renderModal({ keepEntryTimes: true, allowKeepMealTypes: true });

    const draft = await confirm(onConfirm);
    expect(draft).toMatchObject({ targetMealType: KEEP_MEAL_TYPES });
  });
});
