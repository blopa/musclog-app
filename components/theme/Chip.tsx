import type { LucideIcon } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

/**
 * - `outline`: a choice among several, selected = accent-tinted fill and accent border (gym
 *   equipment, weight-unit override, restriction kind, injury expiry).
 * - `solid`: a compact action or a single-letter choice on the overlay surface, selected = full
 *   accent fill (the session action chips, the review weekday, the rest-timer presets).
 * - `speech`: something a person says, drawn as a speech bubble (a square bottom-left corner) that
 *   wraps onto more lines; selected = full accent fill (the sentences on What's new).
 */
export type ChipVariant = 'outline' | 'solid' | 'speech';

/**
 * `radio`/`checkbox` report `selected` as checked to a screen reader; `button` is a plain action
 * that has no selected state of its own.
 */
export type ChipRole = 'radio' | 'checkbox' | 'button';

type ChipProps = {
  label: string;
  onPress?: () => void;
  selected?: boolean;
  variant?: ChipVariant;
  role?: ChipRole;
  icon?: LucideIcon;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

/**
 * A compact choice or action on the control radius. Drawn 36pt tall and padded out to a 44pt
 * touch target with `hitSlop`, so a row of chips stays dense without shrinking what you can hit.
 */
export function Chip({
  label,
  onPress,
  selected = false,
  variant = 'outline',
  role = 'radio',
  icon: Icon,
  disabled = false,
  accessibilityLabel,
  testID,
}: ChipProps) {
  const theme = useTheme();
  const isOutline = variant === 'outline';
  const isSpeech = variant === 'speech';

  let surface: string;
  let ink: string;
  let textClass: string;
  if (isOutline) {
    surface = selected
      ? 'border-accent-primary bg-accent-primary/20'
      : 'border-border-light bg-bg-card';
    ink = selected ? theme.colors.accent.primary : theme.colors.text.primary;
    textClass = selected ? 'text-accent-primary' : 'text-text-primary';
  } else {
    // `speech` is filled like `solid`; only its shape and its wrapping differ.
    surface = selected
      ? 'border-transparent bg-accent-primary'
      : 'border-transparent bg-bg-overlay';
    ink = selected ? theme.colors.text.onAccent : theme.colors.text.primary;
    textClass = selected ? 'text-text-on-accent' : 'text-text-primary';
  }

  if (disabled) {
    ink = theme.colors.text.tertiary;
    textClass = 'text-text-tertiary';
  }

  const checked = role === 'button' ? undefined : selected;

  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked, selected: checked, disabled }}
      aria-checked={checked}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      hitSlop={4}
      className={`min-h-9 min-w-9 flex-row items-center justify-center border active:opacity-70 ${
        isSpeech
          ? 'max-w-full gap-2 rounded-card rounded-bl-tag px-3 py-2'
          : 'gap-1.5 rounded-control px-3'
      } ${surface}`}
    >
      {Icon ? <Icon size={theme.iconSize.sm} color={ink} /> : null}
      <Text className={`text-sm font-medium ${isSpeech ? 'shrink' : ''} ${textClass}`}>
        {label}
      </Text>
    </Pressable>
  );
}
