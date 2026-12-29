import { LucideIcon } from 'lucide-react-native';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { Sticker } from 'platework/src/skin/Sticker';
import { usePressTravel } from 'platework/src/skin/usePressTravel';
import { insetWidth, layoutActionLabel } from 'platework/src/utils/fitText';
import { Pressable, Text } from 'react-native';

import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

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
  skinTone?: ToneName;
};

export function ActionButton(props: ActionButtonProps) {
  const { skin } = useTheme();
  return isPlated(skin) ? <SkinActionButton {...props} /> : <FlatActionButton {...props} />;
}

function SkinActionButton({ label, icon: Icon, onPress, skinTone = 'primary' }: ActionButtonProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const press = usePressTravel();
  const { width, fontScale, onLayout } = useMeasuredWidth();
  const tilePadding = theme.spacing.padding.md;
  const stickerSize = theme.size['8'];
  const faceWidth = width === null ? null : width - theme.skin.plateOffset.sm;
  const contentWidth = insetWidth(faceWidth, tilePadding + theme.skin.outline.regular);
  const { showIcon, fontSize } = layoutActionLabel(label, contentWidth, {
    iconWidth: stickerSize + theme.skin.plateOffset.sm,
    gap: TILE_GAP,
    comfortableSize: LABEL_COMFORTABLE_SIZE,
    maxSize: LABEL_MAX_SIZE,
    minSize: LABEL_MIN_SIZE,
    fontScale,
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label.replace(/\n/g, ' ')}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onLayout={onLayout}
      style={{ width: '100%' }}
    >
      <SkinSurface
        tone={skinTone}
        plate="sm"
        outline="regular"
        tier="rect"
        press={press.progress}
        radius={theme.borderRadius.control}
        faceStyle={{
          minHeight: theme.size['16'],
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: tilePadding,
          paddingVertical: 12,
          gap: TILE_GAP,
        }}
      >
        {showIcon ? (
          <Sticker tone={skinTone} size={stickerSize}>
            {(ink) => (
              <Icon size={theme.iconSize.lg} color={ink} strokeWidth={theme.strokeWidth.medium} />
            )}
          </Sticker>
        ) : null}
        <Text
          className={`min-w-0 flex-1 font-semibold leading-tight ${showIcon ? '' : 'text-center'}`}
          style={{ fontSize, color: skin.tones[skinTone].ink }}
        >
          {label}
        </Text>
      </SkinSurface>
    </Pressable>
  );
}

function FlatActionButton({ tone, label, icon: Icon, onPress }: ActionButtonProps) {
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
