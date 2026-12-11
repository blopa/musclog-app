import { act, fireEvent, render, screen } from '@testing-library/react';

import { GenericEditModal } from '@/components/modals/GenericEditModal';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/theme/IconPicker', () => ({ IconPicker: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US', exists: () => false } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    children,
    footer,
    onClose,
  }: {
    visible: boolean;
    children?: React.ReactNode;
    footer?: React.ReactNode;
    onClose: () => void;
  }) =>
    visible ? (
      <div>
        <button onClick={onClose}>back</button>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    title,
    confirmLabel,
    cancelLabel,
    onConfirm,
    onClose,
  }: {
    visible: boolean;
    title: string;
    confirmLabel: string;
    cancelLabel: string;
    onConfirm: () => void;
    onClose: () => void;
  }) =>
    visible ? (
      <div>
        <span>{title}</span>
        <button onClick={onConfirm}>{confirmLabel}</button>
        <button onClick={onClose}>{cancelLabel}</button>
      </div>
    ) : null,
}));

const fields = [
  { key: 'title', label: 'Title', type: 'text' as const },
  { key: 'body', label: 'Body', type: 'text' as const, multiline: true },
];
const initialValues = { title: 'Old title', body: 'Old body' };
const discardTitle = 'common.discardChanges.title';
const keepEditing = 'common.discardChanges.keepEditing';
const discard = 'common.discardChanges.discard';

function renderModal(overrides: Partial<React.ComponentProps<typeof GenericEditModal>> = {}) {
  const onClose = jest.fn();
  const onSave = jest.fn();
  render(
    <GenericEditModal
      visible
      onClose={onClose}
      title="Note"
      fields={fields}
      initialValues={initialValues}
      onSave={onSave}
      submitLabel="Save"
      {...overrides}
    />
  );
  return { onClose, onSave };
}

function typeInTitle(value: string) {
  fireEvent.change(screen.getByDisplayValue('Old title'), { target: { value } });
}

describe('GenericEditModal discard guard', () => {
  it('closes an untouched form at once without a confirmation', () => {
    const { onClose } = renderModal();

    fireEvent.click(screen.getByText('back'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(discardTitle)).toBeNull();
  });

  it('asks before closing a form that was typed in', () => {
    const { onClose } = renderModal();

    act(() => typeInTitle('New title'));
    fireEvent.click(screen.getByText('back'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(discardTitle)).toBeTruthy();
  });

  it('closes when the person confirms discarding, and stays open on keep editing', () => {
    const { onClose } = renderModal();

    act(() => typeInTitle('New title'));
    fireEvent.click(screen.getByText('back'));
    fireEvent.click(screen.getByText(keepEditing));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText(discardTitle)).toBeNull();

    fireEvent.click(screen.getByText('back'));
    fireEvent.click(screen.getByText(discard));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('saves then closes without asking after typing', async () => {
    const { onClose, onSave } = renderModal();

    act(() => typeInTitle('New title'));
    await act(async () => {
      fireEvent.click(screen.getByText('Save'));
    });

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'New title' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(discardTitle)).toBeNull();
  });
});
