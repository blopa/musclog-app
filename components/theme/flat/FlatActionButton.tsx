import {
  ACTION_BUTTON_LABEL_LAYOUT,
  actionButtonPressProps,
  type ActionButtonProps,
  type ActionButtonTone,
} from 'platework/src/components/ActionButton';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { insetWidth, layoutActionLabel } from 'platework/src/utils/fitText';
import { Pressable, Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type ToneStyle = {
  bgColor: string;
  iconColor: string;
  textColor: string;
};

export function FlatActionButton({ tone, label, icon: Icon, onPress }: ActionButtonProps) {
  const theme = useTheme();
  const tilePadding = theme.spacing.padding.base;
  const { width: tileWidth, fontScale, onLayout } = useMeasuredWidth();
  const { showIcon, fontSize } = layoutActionLabel(label, insetWidth(tileWidth, tilePadding), {
    ...ACTION_BUTTON_LABEL_LAYOUT,
    iconWidth: theme.iconSize.lg,
    fontScale,
  });

  const toneConfig: Record<ActionButtonTone, ToneStyle> = {
    accent: {
      bgColor: theme.colors.accent.primary,
      iconColor: theme.colors.text.onAccent,
      textColor: 'text-text-on-accent',
    },
    muted: {
      bgColor: theme.colors.background.tint,
      iconColor: theme.colors.text.primary,
      textColor: 'text-text-primary',
    },
  };

  const config = toneConfig[tone];

  return (
    <Pressable
      {...actionButtonPressProps({ label, onPress })}
      className="w-full flex-row items-center rounded-control py-3 active:opacity-80"
      style={{
        minHeight: theme.size['16'],
        backgroundColor: config.bgColor,
        paddingHorizontal: tilePadding,
        gap: ACTION_BUTTON_LABEL_LAYOUT.gap,
      }}
      onLayout={onLayout}
    >
      {showIcon ? (
        <Icon
          size={theme.iconSize.lg}
          color={config.iconColor}
          strokeWidth={theme.strokeWidth.medium}
        />
      ) : null}
      <Text
        className={`min-w-0 flex-1 font-semibold leading-tight ${config.textColor} ${showIcon ? '' : 'text-center'}`}
        style={{ fontSize }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
