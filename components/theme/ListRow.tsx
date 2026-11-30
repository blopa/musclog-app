import { Check, CheckCircle2, ChevronRight, Circle } from 'lucide-react-native';
import { type ComponentType, type ReactNode, useContext } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ListGroupContext } from '@/components/theme/ListGroup';
import { useTheme } from '@/hooks/useTheme';

export type ListRowVariant = 'card' | 'filled' | 'grouped';

type ListRowProps = {
  title: string;
  onPress?: () => void;
  subtitle?: string;
  overline?: string;
  icon?: ComponentType<{ size: number; color: string }>;
  iconColor?: string;
  leading?: ReactNode;
  titleColor?: string;
  value?: string;
  trailing?: ReactNode | null;
  variant?: ListRowVariant;
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

export function ListRow({
  title,
  onPress,
  subtitle,
  overline,
  icon: Icon,
  iconColor,
  leading,
  titleColor,
  value,
  trailing,
  variant = 'filled',
  selected,
  disabled = false,
  accessibilityLabel,
  testID,
}: ListRowProps) {
  const theme = useTheme();
  const isChoice = selected !== undefined;
  const isGrouped = variant === 'grouped';
  const { flush } = useContext(ListGroupContext);
  let surface = 'rounded-control bg-bg-tint';
  if (variant === 'card') {
    surface = 'rounded-control border border-border-light bg-bg-card';
  } else if (isGrouped) {
    surface = '';
  }

  let choiceBorder = '';
  if (isChoice && !isGrouped) {
    choiceBorder = selected ? 'border-2 border-accent-primary' : 'border-2 border-transparent';
  }

  let defaultTrailing: ReactNode = (
    <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
  );
  if (isChoice && isGrouped) {
    defaultTrailing = selected ? (
      <Check size={theme.iconSize.md} color={theme.colors.accent.primary} />
    ) : null;
  } else if (isChoice) {
    defaultTrailing = selected ? (
      <CheckCircle2 size={theme.iconSize.md} color={theme.colors.accent.primary} />
    ) : (
      <Circle size={theme.iconSize.md} color={theme.colors.text.tertiary} />
    );
  }

  return (
    <Pressable
      accessibilityRole={isChoice ? 'radio' : 'button'}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={subtitle}
      accessibilityState={isChoice ? { selected, disabled } : { disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      android_ripple={isGrouped ? { color: theme.colors.background.ink10 } : undefined}
      className={`flex-row items-center gap-3 py-3 ${
        flush && isGrouped ? 'min-h-14 px-6 active:bg-ink/5' : 'px-4 active:opacity-80'
      } ${isGrouped && !flush ? 'min-h-[52px]' : 'min-h-14'} ${surface} ${choiceBorder}`}
    >
      {leading ??
        (Icon ? (
          <Icon
            size={theme.iconSize.md}
            color={
              iconColor ?? (isGrouped ? theme.colors.text.secondary : theme.colors.accent.primary)
            }
          />
        ) : null)}
      <View className="min-w-0 flex-1">
        {overline ? (
          <Text className="text-xs font-medium text-text-secondary">{overline}</Text>
        ) : null}
        <Text
          className="text-base font-medium text-text-primary"
          style={titleColor ? { color: titleColor } : undefined}
          numberOfLines={2}
        >
          {title}
        </Text>
        {subtitle ? <Text className="text-xs text-text-secondary">{subtitle}</Text> : null}
      </View>
      {value ? (
        <Text className="shrink-0 text-sm text-text-secondary" numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {trailing === undefined ? defaultTrailing : trailing}
    </Pressable>
  );
}
