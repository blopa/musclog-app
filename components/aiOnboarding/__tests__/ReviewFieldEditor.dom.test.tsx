import { fireEvent, render, screen } from '@testing-library/react';

import { ReviewFieldEditor } from '@/components/aiOnboarding/ReviewFieldEditor';
import type { OnboardingAnswersDraft } from '@/utils/aiOnboarding/contract';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('platework/src/skin/SkinBox', () => {
  const { Pressable, View } = jest.requireActual('react-native');

  return { SkinBox: View, SkinPressable: Pressable };
});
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
jest.mock('platework/src/components/Chip', () => ({ Chip: () => null }));
jest.mock('platework/src/components/TextButton', () => ({
  TextButton: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
    onBlur,
    error,
    icon,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    onBlur?: () => void;
    error?: string | null;
    icon?: React.ReactNode;
  }) => (
    <div>
      <input
        aria-label={label || 'text-input'}
        value={value}
        onChange={(event) => onChangeText(event.target.value)}
        onBlur={onBlur}
      />
      {icon}
      {error ? <span>{error}</span> : null}
    </div>
  ),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: () => null }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/HeightPickerModal', () => ({
  HeightPickerModal: ({
    visible,
    onHeightSelect,
    onClose,
  }: {
    visible: boolean;
    onHeightSelect: (inches: number) => void;
    onClose: () => void;
  }) =>
    visible ? (
      <div>
        <button
          onClick={() => {
            onHeightSelect(72);
            onClose();
          }}
        >
          pick-72-in
        </button>
        <button
          onClick={() => {
            onHeightSelect(24);
            onClose();
          }}
        >
          pick-24-in
        </button>
      </div>
    ) : null,
}));

function renderEditor(
  props: Partial<React.ComponentProps<typeof ReviewFieldEditor>> & {
    draft?: OnboardingAnswersDraft;
  } = {}
) {
  const onChange = jest.fn();
  const onDone = jest.fn();
  render(
    <ReviewFieldEditor
      field="heightCm"
      draft={props.draft ?? { heightCm: 170 }}
      units={props.units ?? 'imperial'}
      onChange={props.onChange ?? onChange}
      onDone={props.onDone ?? onDone}
    />
  );

  return { onChange, onDone };
}

describe('ReviewFieldEditor heightCm', () => {
  it('uses BodyMeasureInput ft + in picker in imperial mode without a visible label and saves cm', () => {
    const { onChange, onDone } = renderEditor({ draft: { heightCm: 170 }, units: 'imperial' });

    expect(screen.queryByText('aiOnboarding.fields.height')).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('5 ft 7 in')).toBeTruthy();

    fireEvent.click(screen.getByText('5 ft 7 in'));
    fireEvent.click(screen.getByText('pick-72-in'));

    expect(screen.getByText('6 ft 0 in')).toBeTruthy();

    fireEvent.click(screen.getByText('aiOnboarding.review.save'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].heightCm).toBeCloseTo(182.9, 1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('shows the height placeholder when unset in imperial mode', () => {
    renderEditor({ draft: {}, units: 'imperial' });

    expect(screen.getByText('heightPicker.selectHeight')).toBeTruthy();
  });

  it('shows an out-of-range error and skips saving when picked imperial height is invalid', () => {
    const { onChange, onDone } = renderEditor({ draft: { heightCm: 170 }, units: 'imperial' });

    fireEvent.click(screen.getByText('5 ft 7 in'));
    fireEvent.click(screen.getByText('pick-24-in'));
    fireEvent.click(screen.getByText('aiOnboarding.review.save'));

    expect(screen.getByText('aiOnboarding.review.errors.outOfRange')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('uses numeric cm input in metric mode and hides the label', () => {
    const { onChange, onDone } = renderEditor({ draft: { heightCm: 170 }, units: 'metric' });

    expect(screen.queryByText('aiOnboarding.fields.height')).toBeNull();
    expect(screen.getByText('cm')).toBeTruthy();

    const input = screen.getByLabelText('text-input') as HTMLInputElement;
    expect(input.value).toBe('170');

    fireEvent.change(input, { target: { value: '182' } });
    fireEvent.click(screen.getByText('aiOnboarding.review.save'));

    expect(onChange).toHaveBeenCalledWith({ heightCm: 182 });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
