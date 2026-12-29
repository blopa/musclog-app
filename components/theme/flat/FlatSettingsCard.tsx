import { ChevronRight } from 'lucide-react-native';
import {
  type SettingsCardProps,
  settingsPressProps,
  SettingsRowText,
  useSettingsRow,
  withIconStyle,
} from 'platework/src/components/SettingsCard';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function FlatSettingsCard({
  icon,
  title,
  subtitle,
  subtitleLines = 1,
  onPress,
  rightIcon,
  titleColor,
}: SettingsCardProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const { gap, rowPadding, showIcon, fontSize, onLayout } = useSettingsRow(theme, title, {
    icon: theme.size['6'],
    trailing: theme.iconSize.sm,
    gap: theme.spacing.gap.md,
    padding: theme.spacing.padding.base,
  });
  const neutralIcon = withIconStyle(icon, theme.iconSize.md, theme.colors.text.secondary);

  return (
    <Pressable
      {...settingsPressProps({ title, subtitle, onPress }, ripple)}
      onLayout={onLayout}
      className="min-h-[52px] flex-row items-center py-3 active:opacity-80"
      style={{ paddingHorizontal: rowPadding, gap }}
    >
      {showIcon ? (
        <View style={{ width: theme.size['6'], alignItems: 'center', justifyContent: 'center' }}>
          {neutralIcon}
        </View>
      ) : null}
      <SettingsRowText
        title={title}
        subtitle={subtitle}
        titleSize={fontSize}
        titleColor={titleColor}
        subtitleLines={subtitleLines}
      />
      {rightIcon === undefined ? (
        <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
      ) : (
        rightIcon
      )}
    </Pressable>
  );
}
