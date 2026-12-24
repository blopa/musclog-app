import { selectionHaptic } from '@/utils/feedbackHaptics';

export type ChoiceRole = 'radio' | 'checkbox' | 'button';

export type ChoiceProps = {
  accessibilityRole?: ChoiceRole;
  accessibilityState?: { checked?: boolean; selected?: boolean; disabled?: boolean };
  'aria-checked'?: boolean;
  onPress?: () => void;
};

export function choiceProps(
  role: ChoiceRole,
  selected: boolean,
  onPress?: () => void,
  disabled = false
): ChoiceProps {
  const checked = role === 'button' ? undefined : selected;
  const pressable = Boolean(onPress) && !disabled && role !== 'button';

  return {
    accessibilityRole: role,
    accessibilityState: { checked, selected: checked, disabled },
    'aria-checked': checked,
    onPress: pressable
      ? () => {
          selectionHaptic();
          onPress?.();
        }
      : onPress,
  };
}
