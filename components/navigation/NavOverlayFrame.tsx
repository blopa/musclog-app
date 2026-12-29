import { ChevronDown, type LucideIcon } from 'lucide-react-native';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import { isPlated, type ToneName } from 'platework/src/theme/skin';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useTheme } from '@/hooks/useTheme';

const FADE_MS = 160;

export const NAV_OVERLAY_Z_INDEX = 5;

type NavOverlayFrameProps = {
  frameHeight: number;
  bottomOffset: number;
  children: ReactNode;
};

/**
 * The dimmed screen over a held centre button.
 *
 * It is a child of the bottom bar's row, not a modal: a native modal is a new window and would take
 * the held touch off the button, ending the hold. So it is positioned from the bar instead, down to
 * the screen's bottom edge and up the frame's full height, and stacked between the bar's other
 * buttons and the centre one (`NAV_OVERLAY_Z_INDEX`). The scrim is the fixed dark one with fixed
 * white ink (docs/DESIGN.md → surfaces that do not follow the theme). It blocks taps on the screen
 * under it while it is shown.
 */
export function NavOverlayFrame({ frameHeight, bottomOffset, children }: NavOverlayFrameProps) {
  const theme = useTheme();

  return (
    <Animated.View
      entering={FadeIn.duration(FADE_MS)}
      exiting={FadeOut.duration(FADE_MS)}
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: -bottomOffset,
        height: frameHeight,
        zIndex: NAV_OVERLAY_Z_INDEX,
        backgroundColor: theme.colors.background.scrim90,
      }}
    >
      {children}
    </Animated.View>
  );
}

type NavOverlayTargetProps = {
  icon: LucideIcon;
  size: number;
  iconSize: number;
  progress: number;
  highlighted: boolean;
  tone: ToneName;
  flatIconColor: string;
};

export function NavOverlayTarget({
  icon: Icon,
  size,
  iconSize,
  progress,
  highlighted,
  tone,
  flatIconColor,
}: NavOverlayTargetProps) {
  const { colors, skin, borderRadius, strokeWidth } = useTheme();
  const palette = isPlated(skin) ? skin.tones[tone] : undefined;
  const style = { width: size, height: size, transform: [{ scale: 1 + progress * 0.3 }] };

  if (palette) {
    return (
      <SkinSurface
        tone={tone}
        plate="sm"
        outline="strong"
        radius={borderRadius.control}
        style={style}
        faceClassName="items-center justify-center"
      >
        <Icon size={iconSize} color={palette.ink} strokeWidth={strokeWidth.medium} />
      </SkinSurface>
    );
  }

  return (
    <View
      className="items-center justify-center rounded-full"
      style={{
        ...style,
        backgroundColor: highlighted ? colors.accent.primary : colors.overlay.scrim60,
      }}
    >
      <Icon size={iconSize} color={flatIconColor} />
    </View>
  );
}

export function OverlayHint({ text, color }: { text: string; color?: string }) {
  const theme = useTheme();

  return (
    <Text
      maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
      className="text-center text-sm font-medium"
      style={{ color: color ?? theme.colors.overlay.alwaysWhite70 }}
    >
      {text}
    </Text>
  );
}

export function SwipeDownToCancelHint({ progress }: { progress: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const color = progress > 0 ? theme.colors.status.error : theme.colors.overlay.alwaysWhite70;

  return (
    <View className="flex-row items-center justify-center gap-2">
      <ChevronDown size={theme.iconSize.sm} color={color} />
      <OverlayHint text={t('voiceInput.overlay.slideDownToCancel')} color={color} />
    </View>
  );
}
