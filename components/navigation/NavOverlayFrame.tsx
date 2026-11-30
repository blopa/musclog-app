import { ChevronDown } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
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
