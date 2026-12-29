import { Check, CheckCircle2, ChevronRight, Circle } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { ListGroupContext } from 'platework/src/components/ListGroup';
import type { ListRowProps } from 'platework/src/components/ListRow';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { useTheme } from 'platework/src/hooks/useTheme';
import { type ReactNode, useContext } from 'react';
import { Pressable, Text, View } from 'react-native';

export function FlatListRow({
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
  className,
  style,
}: ListRowProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const isChoice = selected !== undefined;
  const isGrouped = variant === 'grouped';
  const { flush } = useContext(ListGroupContext);
  const picked = isGrouped && selected === true;
  const accent = theme.colors.accent.primary;
  const faint = theme.colors.text.tertiary;

  let surface = 'rounded-control bg-bg-tint';
  if (variant === 'card') {
    surface = 'rounded-control border border-border-light bg-bg-card';
  } else if (isGrouped) {
    surface = picked ? 'bg-tint-primary' : '';
  }

  let choiceBorder = '';
  if (isChoice && !isGrouped) {
    choiceBorder = selected ? 'border-2 border-accent-primary' : 'border-2 border-transparent';
  }

  let defaultTrailing: ReactNode = (
    <ChevronIndicator compact icon={ChevronRight} size={theme.iconSize.sm} color={faint} />
  );
  if (picked) {
    defaultTrailing = (
      <View className="h-6 w-6 items-center justify-center rounded-full bg-accent-primary">
        <Check size={theme.iconSize.sm} color={theme.colors.text.onAccent} strokeWidth={3} />
      </View>
    );
  } else if (isChoice && isGrouped) {
    defaultTrailing = null;
  } else if (isChoice) {
    defaultTrailing = selected ? (
      <CheckCircle2 size={theme.iconSize.md} color={accent} />
    ) : (
      <Circle size={theme.iconSize.md} color={faint} />
    );
  }

  const titleStyle = titleColor ? { color: titleColor } : undefined;
  const leadingIconColor =
    iconColor ?? (isGrouped && !picked ? theme.colors.text.secondary : theme.colors.accent.primary);

  return (
    <Pressable
      accessibilityRole={isChoice ? 'radio' : 'button'}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={subtitle}
      accessibilityState={isChoice ? { selected, disabled } : { disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      {...ripple}
      style={style}
      className={`flex-row items-center gap-3 py-3 ${
        flush && isGrouped ? 'min-h-14 px-6 active:bg-ink/5' : 'px-4 active:opacity-80'
      } ${isGrouped && !flush ? 'min-h-[52px]' : 'min-h-14'} ${surface} ${choiceBorder} ${
        isGrouped ? '' : 'overflow-hidden'
      } ${className ?? ''}`}
    >
      {leading ?? (Icon ? <Icon size={theme.iconSize.md} color={leadingIconColor} /> : null)}
      <View className="min-w-0 flex-1">
        {overline ? (
          <Text className="text-xs font-medium text-text-secondary">{overline}</Text>
        ) : null}
        <Text
          className={`text-base text-text-primary ${picked ? 'font-semibold' : 'font-medium'}`}
          style={titleStyle}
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
