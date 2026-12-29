import {
  InfoCardBody,
  infoCardSize,
  type InfoCardSurfaceProps,
} from 'platework/src/components/InfoCard';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function FlatInfoCardSurface(props: InfoCardSurfaceProps) {
  const theme = useTheme();
  const { variant, icon: Icon, size = 'md', expandable = true, onPress } = props;
  const { iconSize, fontSize, circle } = infoCardSize(theme, size);

  const variantStyles = {
    accent: {
      borderColor: `${theme.colors.accent.primary}66`,
      backgroundColor: `${theme.colors.accent.primary}33`,
      accentColor: theme.colors.accent.primary,
      iconTextColor: theme.colors.text.onAccent,
    },
    neutral: {
      borderColor: `${theme.colors.accent.tertiary}10`,
      backgroundColor: `${theme.colors.background.card}60`,
      accentColor: theme.colors.accent.primary,
      iconTextColor: theme.colors.text.onAccent,
    },
    warning: {
      borderColor: `${theme.colors.status.warning}66`,
      backgroundColor: `${theme.colors.background.card}95`,
      accentColor: theme.colors.status.warning,
      iconTextColor: theme.colors.text.primary,
    },
    success: {
      borderColor: `${theme.colors.status.success}66`,
      backgroundColor: `${theme.colors.background.card}95`,
      accentColor: theme.colors.status.success,
      iconTextColor: theme.colors.text.onAccent,
    },
  };
  const { borderColor, backgroundColor, accentColor, iconTextColor } = variantStyles[variant];
  const badge = (
    <View
      className="items-center justify-center rounded-full"
      style={{ backgroundColor: accentColor, width: circle, height: circle }}
    >
      <Icon size={iconSize} color={iconTextColor} />
    </View>
  );

  return (
    <Pressable
      onPress={onPress}
      className="rounded-card border-2 p-4"
      style={{ borderColor, backgroundColor }}
    >
      <InfoCardBody
        {...props}
        expandable={expandable}
        fontSize={fontSize}
        dismissSize={iconSize}
        dismissColor={accentColor}
        labelStyle={{ color: accentColor }}
        messageColor={theme.colors.text.primary}
        badge={badge}
      />
    </Pressable>
  );
}
