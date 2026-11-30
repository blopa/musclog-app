import { ChevronUp, Mic } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { OverlayHint, SwipeDownToCancelHint } from '@/components/navigation/NavOverlayFrame';
import { MAX_CHROME_FONT_SCALE } from '@/constants/fontScale';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useTheme } from '@/hooks/useTheme';
import type { CenterDrag } from '@/utils/centerButtonGesture';

const MAX_TITLE_FONT_SCALE = 1.2;

type CenterHoldMenuProps = {
  drag: CenterDrag;
  canSwitch: boolean;
  buttonTop: number;
};

/** What holding the camera button offers: let go, swipe up, sideways or down. */
export function CenterHoldMenu({ drag, canSwitch, buttonTop }: CenterHoldMenuProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useAppSafeAreaInsets();
  const gap = theme.spacing.padding.base;

  return (
    <View pointerEvents="none" className="flex-1">
      <View
        className="flex-1 items-center justify-center px-6"
        style={{ paddingTop: insets.top + gap }}
      >
        <Text
          maxFontSizeMultiplier={MAX_TITLE_FONT_SCALE}
          className="text-center text-2xl font-semibold"
          style={{ color: theme.colors.text.alwaysWhite }}
        >
          {t('voiceInput.holdMenu.releaseForCamera')}
        </Text>
      </View>
      <View
        className="items-center gap-4 px-6"
        style={{ paddingTop: gap, paddingBottom: buttonTop + gap }}
      >
        <View className="items-center gap-2" style={{ opacity: 1 - drag.down }}>
          <View
            className="h-16 w-16 items-center justify-center rounded-full"
            style={{
              backgroundColor: theme.colors.accent.primary,
              transform: [{ scale: 1 + drag.up * 0.3 }],
            }}
          >
            <Mic size={theme.iconSize.xl} color={theme.colors.text.onAccent} />
          </View>
          <ChevronUp size={theme.iconSize.md} color={theme.colors.text.alwaysWhite} />
          <Text
            maxFontSizeMultiplier={MAX_CHROME_FONT_SCALE}
            className="text-center text-base font-semibold"
            style={{ color: theme.colors.text.alwaysWhite }}
          >
            {t('voiceInput.holdMenu.swipeUpToSpeak')}
          </Text>
        </View>
        {canSwitch ? <OverlayHint text={t('voiceInput.holdMenu.swipeSideToVoice')} /> : null}
        <SwipeDownToCancelHint progress={drag.down} />
      </View>
    </View>
  );
}
