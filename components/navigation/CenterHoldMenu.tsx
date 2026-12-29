import { ChevronUp, Mic } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { MAX_CHROME_FONT_SCALE } from 'platework/src/theme/fontScale';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import {
  NavOverlayTarget,
  OverlayHint,
  SwipeDownToCancelHint,
} from '@/components/navigation/NavOverlayFrame';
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
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const insets = useAppSafeAreaInsets();
  const gap = theme.spacing.padding.base;

  return (
    <View pointerEvents="none" className="flex-1">
      <View
        className="flex-1 items-center justify-center px-6"
        style={{ paddingTop: insets.top + gap }}
      >
        {isPlated(theme.skin) ? (
          <SkinSurface
            tone="paper"
            plate="md"
            outline="strong"
            tier="slab"
            faceClassName="px-4 py-3"
            faceStyle={{ alignItems: 'center', justifyContent: 'center' }}
          >
            <Text
              maxFontSizeMultiplier={MAX_TITLE_FONT_SCALE}
              className="text-center text-2xl font-semibold"
              style={[displayFont, { color: theme.skin.tones.paper.ink }]}
            >
              {t('voiceInput.holdMenu.releaseForCamera')}
            </Text>
          </SkinSurface>
        ) : (
          <Text
            maxFontSizeMultiplier={MAX_TITLE_FONT_SCALE}
            className="text-center text-2xl font-semibold"
            style={{ color: theme.colors.text.alwaysWhite }}
          >
            {t('voiceInput.holdMenu.releaseForCamera')}
          </Text>
        )}
      </View>
      <View
        className="items-center gap-4 px-6"
        style={{ paddingTop: gap, paddingBottom: buttonTop + gap }}
      >
        <View className="items-center gap-2" style={{ opacity: 1 - drag.down }}>
          <NavOverlayTarget
            icon={Mic}
            size={64}
            iconSize={theme.iconSize.xl}
            progress={drag.up}
            highlighted
            tone="primary"
            flatIconColor={theme.colors.text.onAccent}
          />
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
