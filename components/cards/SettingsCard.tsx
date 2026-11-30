import { ChevronRight } from 'lucide-react-native';
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useIsCramped } from '@/hooks/useIsCramped';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { insetWidth, layoutIconRow } from '@/utils/fitText';

const MIN_TITLE_SIZE = 14;

export function SettingsCard({
  icon,
  title,
  subtitle,
  subtitleLines = 1,
  onPress,
  rightIcon,
  titleColor,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  subtitleLines?: number;
  onPress: () => void;
  rightIcon?: ReactNode;
  titleColor?: string;
}) {
  const theme = useTheme();
  const cramped = useIsCramped();
  const { width: rowWidth, fontScale, onLayout } = useMeasuredWidth();
  const gap = theme.spacing.gap.md;
  const rowPadding = theme.spacing.padding.base;
  const { showIcon, fontSize } = layoutIconRow([title], insetWidth(rowWidth, rowPadding), {
    fontSize: theme.typography.fontSize.base,
    minSize: MIN_TITLE_SIZE,
    iconRoom: theme.size['6'] + gap,
    trailingRoom: theme.iconSize.sm + gap,
    dropIcon: cramped,
    fontScale,
  });
  const neutralIcon = isValidElement(icon)
    ? cloneElement(icon as ReactElement<{ size?: number; color?: string }>, {
        size: theme.iconSize.md,
        color: theme.colors.text.secondary,
      })
    : icon;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      onPress={onPress}
      android_ripple={{ color: theme.colors.background.ink10 }}
      onLayout={onLayout}
      className="min-h-[52px] flex-row items-center py-3 active:opacity-80"
      style={{ paddingHorizontal: rowPadding, gap }}
    >
      {showIcon ? (
        <View style={{ width: theme.size['6'], alignItems: 'center', justifyContent: 'center' }}>
          {neutralIcon}
        </View>
      ) : null}
      <View style={{ flex: 1, flexShrink: 1, minWidth: 0 }}>
        <Text
          style={{
            fontSize,
            fontWeight: theme.typography.fontWeight.semibold,
            color: titleColor || theme.colors.text.primary,
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            fontSize: theme.typography.fontSize.sm,
            color: theme.colors.text.secondary,
          }}
          numberOfLines={subtitleLines}
        >
          {subtitle}
        </Text>
      </View>
      {rightIcon === undefined ? (
        <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
      ) : (
        rightIcon
      )}
    </Pressable>
  );
}
