import { Check, type LucideIcon } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { plateReserveStyle, SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { choiceProps, type ChoiceRole } from '@/components/theme/choiceProps';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { usePressRipple } from '@/hooks/usePressRipple';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

export type ChipVariant = 'outline' | 'solid' | 'speech' | 'tab';

export type ChipRole = ChoiceRole;

export type ChipIdleStyle = 'framed' | 'framedOnTint';

type ChipProps = {
  label: string;
  onPress?: () => void;
  selected?: boolean;
  variant?: ChipVariant;
  role?: ChipRole;
  icon?: LucideIcon;
  platedTone?: Exclude<ToneName, 'dark'>;
  disabled?: boolean;
  checkmark?: boolean;
  idleStyle?: ChipIdleStyle;
  accessibilityLabel?: string;
  testID?: string;
};

export function Chip(props: ChipProps) {
  const theme = useTheme();

  if (!isPlated(theme.skin)) {
    return <FlatChip {...props} />;
  }

  const isIdleBareTab = props.variant === 'tab' && !props.selected && props.idleStyle === undefined;

  return isIdleBareTab ? <PlatedIdleTab {...props} /> : <PlatedChip {...props} />;
}

function FlatChip({
  label,
  onPress,
  selected = false,
  variant = 'outline',
  role = 'radio',
  icon: Icon,
  disabled = false,
  checkmark = false,
  idleStyle,
  accessibilityLabel,
  testID,
}: ChipProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const isOutline = variant === 'outline';
  const isSpeech = variant === 'speech';
  const isTab = variant === 'tab';

  let surface: string;
  let ink: string;
  let textClass: string;
  if (isOutline) {
    surface = selected
      ? 'border-accent-primary bg-tint-primary-strong'
      : 'border-border-light bg-bg-card';
    ink = selected ? theme.colors.accent.primary : theme.colors.text.primary;
    textClass = selected ? 'text-accent-primary' : 'text-text-primary';
  } else if (isTab) {
    const idle = idleStyle === 'framedOnTint' ? 'bg-bg-card' : 'bg-bg-tint';
    surface = selected ? 'border-transparent bg-accent-primary' : `border-border-light ${idle}`;
    ink = selected ? theme.colors.text.onAccent : theme.colors.text.secondary;
    textClass = selected ? 'text-text-on-accent' : 'text-text-secondary';
  } else {
    surface = selected ? 'border-transparent bg-accent-primary' : 'border-transparent bg-bg-tint';
    ink = selected ? theme.colors.text.onAccent : theme.colors.text.primary;
    textClass = selected ? 'text-text-on-accent' : 'text-text-primary';
  }

  if (disabled) {
    ink = theme.colors.text.tertiary;
    textClass = 'text-text-tertiary';
  }

  return (
    <Pressable
      {...ripple}
      {...choiceProps(role, selected, onPress, disabled)}
      accessibilityLabel={accessibilityLabel}
      aria-disabled={disabled}
      disabled={disabled}
      testID={testID}
      hitSlop={4}
      className={`min-h-9 min-w-9 flex-row items-center justify-center overflow-hidden border active:opacity-70 ${
        isSpeech
          ? 'max-w-full gap-2 rounded-card rounded-bl-tag px-3 py-2'
          : `gap-1.5 rounded-control ${isTab ? 'px-4' : 'px-3'}`
      } ${surface}`}
    >
      {Icon ? <Icon size={theme.iconSize.sm} color={ink} /> : null}
      <Text className={`text-sm font-medium ${isSpeech ? 'shrink' : ''} ${textClass}`}>
        {label}
      </Text>
      {checkmark && selected ? <Check size={theme.iconSize.sm} color={ink} /> : null}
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
  checkmark = false,
  accessibilityLabel,
  testID,
}: ChipProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const displayFont = useDisplayFont();
  const press = usePressTravel();
  const isSpeech = variant === 'speech';
  const isTab = variant === 'tab';
  const drawsPlate = (selected || Boolean(platedTone)) && !disabled;
  const tone: ToneName = platedTone ?? (drawsPlate ? 'primary' : 'dark');

  let ink = skin.tones[tone].ink;
  if (disabled && !platedTone) {
    ink = theme.colors.text.tertiary;
  }

  const faceClassName = `${platedTone ? 'min-h-11' : 'min-h-9'} flex-row items-center justify-center ${
    isTab ? 'px-4' : 'px-3'
  } ${isSpeech ? 'max-w-full gap-2 py-2' : 'gap-1.5'}`;

  return (
    <Pressable
      {...choiceProps(role, selected, onPress, disabled)}
      accessibilityLabel={accessibilityLabel}
      aria-disabled={disabled}
      disabled={disabled}
      onPressIn={drawsPlate ? press.onPressIn : undefined}
      onPressOut={drawsPlate ? press.onPressOut : undefined}
      testID={testID}
      hitSlop={4}
      className={`${platedTone ? 'min-h-11' : 'min-h-9'} min-w-9 flex-row items-center justify-center ${
        !drawsPlate && !disabled ? 'active:opacity-70' : ''
      }`}
      style={[
        disabled && platedTone ? { opacity: 0.5 } : undefined,
        isTab && !selected ? plateReserveStyle(skin, 'sm') : undefined,
      ]}
    >
      <SkinSurface
        tone={tone}
        plate={drawsPlate ? 'sm' : 'none'}
        tier="rect"
        radius={isSpeech ? theme.borderRadius.card : theme.borderRadius.control}
        press={drawsPlate ? press.progress : undefined}
        testID={testID ? `${testID}-surface` : undefined}
        faceClassName={faceClassName}
        faceStyle={isSpeech ? { borderBottomLeftRadius: theme.borderRadius.tag } : undefined}
      >
        {Icon ? <Icon size={theme.iconSize.sm} color={ink} /> : null}
        <Text
          className={`text-sm ${platedTone ? 'font-semibold' : 'font-medium'} ${isSpeech ? 'shrink' : ''}`}
          style={[platedTone ? displayFont : undefined, { color: ink }]}
        >
          {label}
        </Text>
        {checkmark && selected ? <Check size={theme.iconSize.sm} color={ink} /> : null}
      </SkinSurface>
    </Pressable>
  );
}

function PlatedIdleTab({
  label,
  onPress,
  role = 'radio',
  icon: Icon,
  disabled = false,
  accessibilityLabel,
  testID,
}: ChipProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const ink = disabled ? theme.colors.text.tertiary : theme.colors.text.secondary;

  return (
    <Pressable
      {...choiceProps(role, false, onPress, disabled)}
      accessibilityLabel={accessibilityLabel}
      aria-disabled={disabled}
      disabled={disabled}
      testID={testID}
      hitSlop={4}
      className={`min-h-9 min-w-9 flex-row items-center justify-center ${
        disabled ? 'opacity-50' : 'active:opacity-70'
      }`}
      style={plateReserveStyle(skin, 'sm')}
    >
      <View className="min-h-9 flex-row items-center justify-center gap-1.5 px-4">
        {Icon ? <Icon size={theme.iconSize.sm} color={ink} /> : null}
        <Text className="text-sm font-medium" style={{ color: ink }}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
