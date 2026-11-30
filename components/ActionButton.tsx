import { LucideIcon } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { insetWidth, layoutActionLabel } from '@/utils/fitText';

export type ActionButtonTone = 'accent' | 'muted';

const TILE_GAP = 12;
const LABEL_MAX_SIZE = 16;
const LABEL_COMFORTABLE_SIZE = 13;
const LABEL_MIN_SIZE = 10;

type ToneStyle = {
  bgColor: string;
  iconColor: string;
  textColor: string;
};

type ActionButtonProps = {
  tone: ActionButtonTone;
  label: string;
  icon: LucideIcon;
  onPress?: () => void;
};

export function ActionButton({ tone, label, icon: Icon, onPress }: ActionButtonProps) {
  const theme = useTheme();
  const tilePadding = theme.spacing.padding.base;
  const { width: tileWidth, fontScale, onLayout } = useMeasuredWidth();
  const { showIcon, fontSize } = layoutActionLabel(label, insetWidth(tileWidth, tilePadding), {
    iconWidth: theme.iconSize.lg,
    gap: TILE_GAP,
    comfortableSize: LABEL_COMFORTABLE_SIZE,
    maxSize: LABEL_MAX_SIZE,
    minSize: LABEL_MIN_SIZE,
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
      accessibilityRole="button"
      accessibilityLabel={label.replace(/\n/g, ' ')}
      className="w-full flex-row items-center rounded-control py-3 active:opacity-80"
      style={{
        minHeight: theme.size['16'],
        backgroundColor: config.bgColor,
        paddingHorizontal: tilePadding,
        gap: TILE_GAP,
      }}
      onPress={onPress}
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
