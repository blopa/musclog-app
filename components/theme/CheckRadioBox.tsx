import { Check } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import { toggleHaptic } from '@/utils/feedbackHaptics';
import { isPlated } from '@/utils/skin';

type TestToggleProps = {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  type?: 'checkbox' | 'radio';
};

export type CheckBoxIndicatorProps = {
  checked: boolean;
  type?: 'checkbox' | 'radio';
  size?: 'sm' | 'md';
  accentFlat?: boolean;
};

export function CheckBoxIndicator({
  checked,
  type = 'checkbox',
  size = 'md',
  accentFlat = false,
}: CheckBoxIndicatorProps) {
  const theme = useTheme();
  const { skin } = theme;
  const plated = isPlated(skin);
  const indicatorColor = plated ? skin.tones.primary.ink : theme.colors.accent.primary;
  const sizeClass = size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';
  const radiusClass =
    type === 'radio' ? 'rounded-full' : size === 'sm' ? 'rounded-inner' : 'rounded-tag';
  const radiusToken =
    type === 'radio'
      ? theme.borderRadius.full
      : size === 'sm'
        ? theme.borderRadius.inner
        : theme.borderRadius.tag;

  const indicator = !checked ? null : type === 'checkbox' ? (
    <Check size={theme.iconSize.sm} color={indicatorColor} />
  ) : (
    <View className="h-3 w-3 rounded-full" style={{ backgroundColor: indicatorColor }} />
  );

  if (plated) {
    return (
      <SkinSurface
        tone={checked ? 'primary' : 'dark'}
        plate="none"
        outline="regular"
        tier="rect"
        radius={radiusToken}
        className={sizeClass}
        faceClassName="items-center justify-center"
      >
        {indicator}
      </SkinSurface>
    );
  }

  return (
    <View
      className={`${sizeClass} items-center justify-center border ${
        accentFlat ? '' : 'border-ink/20 bg-bg-card'
      } ${radiusClass}`}
      style={
        accentFlat
          ? {
              borderColor: checked ? theme.colors.accent.primary : theme.colors.background.ink20,
              backgroundColor: checked ? theme.colors.accent.primary10 : 'transparent',
            }
          : undefined
      }
    >
      {indicator}
    </View>
  );
}

export function CheckRadioBox({
  label,
  description,
  value,
  onValueChange,
  type = 'checkbox',
}: TestToggleProps) {
  return (
    <Pressable
      accessibilityRole={type}
      aria-checked={value}
      className={`flex-row gap-3 active:opacity-90 ${description ? 'items-start' : 'items-center'}`}
      onPress={() => {
        toggleHaptic(!value);
        onValueChange(!value);
      }}
    >
      <CheckBoxIndicator checked={value} type={type} />
      <View className="shrink gap-1">
        <Text className="text-sm font-medium text-text-primary">{label}</Text>
        {description ? <Text className="text-xs text-text-secondary">{description}</Text> : null}
      </View>
    </Pressable>
  );
}
