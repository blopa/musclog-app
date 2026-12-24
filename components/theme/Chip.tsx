import type { LucideIcon } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { usePressRipple } from '@/hooks/usePressRipple';
import { useTheme } from '@/hooks/useTheme';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import { isPlated, type ToneName } from '@/utils/skin';

export type ChipVariant = 'outline' | 'solid' | 'speech';

export type ChipRole = 'radio' | 'checkbox' | 'button';

type ChipProps = {
  label: string;
  onPress?: () => void;
  selected?: boolean;
  variant?: ChipVariant;
  role?: ChipRole;
  icon?: LucideIcon;
  platedTone?: Exclude<ToneName, 'dark'>;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

function selectionPress(onPress: ChipProps['onPress'], role: ChipRole, disabled: boolean) {
  if (!onPress || disabled || role === 'button') {
    return onPress;
  }

  return () => {
    selectionHaptic();
    onPress();
  };
}

export function Chip(props: ChipProps) {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return <PlatedChip {...props} />;
  }

  return <FlatChip {...props} />;
}

function FlatChip({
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
  const ripple = usePressRipple();
  const isOutline = variant === 'outline';
  const isSpeech = variant === 'speech';

  let surface: string;
  let ink: string;
  let textClass: string;
  if (isOutline) {
    surface = selected
      ? 'border-accent-primary bg-tint-primary-strong'
      : 'border-border-light bg-bg-card';
    ink = selected ? theme.colors.accent.primary : theme.colors.text.primary;
    textClass = selected ? 'text-accent-primary' : 'text-text-primary';
  } else {
    surface = selected ? 'border-transparent bg-accent-primary' : 'border-transparent bg-bg-tint';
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
      {...ripple}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked, selected: checked, disabled }}
      aria-checked={checked}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={selectionPress(onPress, role, disabled)}
      testID={testID}
      hitSlop={4}
      className={`min-h-9 min-w-9 flex-row items-center justify-center overflow-hidden border active:opacity-70 ${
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

function PlatedChip({
  label,
  onPress,
  selected = false,
  variant = 'outline',
  role = 'radio',
  icon: Icon,
  platedTone,
  disabled = false,
  accessibilityLabel,
  testID,
}: ChipProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const displayFont = useDisplayFont();
  const press = usePressTravel();
  const isSpeech = variant === 'speech';
  const drawsPlate = (selected || Boolean(platedTone)) && !disabled;
  const tone: ToneName = platedTone ?? (drawsPlate ? 'primary' : 'dark');
  const ink = disabled && !platedTone ? theme.colors.text.tertiary : skin.tones[tone].ink;
  const checked = role === 'button' ? undefined : selected;

  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked, selected: checked, disabled }}
      aria-checked={checked}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={selectionPress(onPress, role, disabled)}
      onPressIn={drawsPlate ? press.onPressIn : undefined}
      onPressOut={drawsPlate ? press.onPressOut : undefined}
      testID={testID}
      hitSlop={4}
      className={`${platedTone ? 'min-h-11' : 'min-h-9'} min-w-9 flex-row items-center justify-center`}
      style={disabled && platedTone ? { opacity: 0.5 } : undefined}
    >
      <SkinSurface
        tone={tone}
        plate={drawsPlate ? 'sm' : 'none'}
        tier="rect"
        radius={isSpeech ? theme.borderRadius.card : theme.borderRadius.control}
        press={drawsPlate ? press.progress : undefined}
        testID={testID ? `${testID}-surface` : undefined}
        faceClassName={`${platedTone ? 'min-h-11' : 'min-h-9'} flex-row items-center justify-center px-3 ${
          isSpeech ? 'max-w-full gap-2 py-2' : 'gap-1.5'
        }`}
        faceStyle={isSpeech ? { borderBottomLeftRadius: theme.borderRadius.tag } : undefined}
      >
        {Icon ? <Icon size={theme.iconSize.sm} color={ink} /> : null}
        <Text
          className={`text-sm ${platedTone ? 'font-semibold' : 'font-medium'} ${isSpeech ? 'shrink' : ''}`}
          style={[platedTone ? displayFont : undefined, { color: ink }]}
        >
          {label}
        </Text>
      </SkinSurface>
    </Pressable>
  );
}
