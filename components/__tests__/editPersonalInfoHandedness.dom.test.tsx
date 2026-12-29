import { fireEvent, render, screen } from '@testing-library/react';

import { EditPersonalInfoModal } from '@/components/modals/EditPersonalInfoModal';

jest.mock('@/components/modals/DiscardChangesModal', () => ({ DiscardChangesModal: () => null }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/components/AvatarSelector', () => ({ AvatarSelector: () => null }));
jest.mock('@/components/BirthdayNotes', () => ({ BirthdayNotes: () => null }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('platework/src/components/TextInput', () => ({ TextInput: () => null }));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
  }: {
    children: React.ReactNode;
    footer: React.ReactNode;
  }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('platework/src/components/SegmentedControl', () => ({
  SegmentedControl: ({
    options,
    value,
    onValueChange,
  }: {
    options: { label: string; value: string }[];
    value: string;
    onValueChange: (value: string) => void;
  }) => (
    <div>
      {options.map((option) => (
        <button
          key={option.value}
          aria-pressed={option.value === value}
          onClick={() => onValueChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  ),
}));

describe('profile handedness', () => {
  it('defaults to right-handed and saves a changed selection', () => {
    const onSave = jest.fn();
    render(<EditPersonalInfoModal visible onClose={jest.fn()} onSave={onSave} />);
    expect(
      screen
        .getByRole('button', { name: 'editPersonalInfo.rightHanded' })
        .getAttribute('aria-pressed')
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'editPersonalInfo.bothHands' }));
    fireEvent.click(screen.getByRole('button', { name: 'editPersonalInfo.saveChanges' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ handedness: 'both' }));
  });

  it('selects the saved handedness when opened', () => {
    render(
      <EditPersonalInfoModal
        visible
        onClose={jest.fn()}
        initialData={{ fullName: '', email: '', dob: '', gender: 'other', handedness: 'left' }}
      />
    );
    expect(
      screen
        .getByRole('button', { name: 'editPersonalInfo.leftHanded' })
        .getAttribute('aria-pressed')
    ).toBe('true');
  });
});
