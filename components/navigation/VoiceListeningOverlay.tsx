import { ChevronUp, Lock, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { OverlayHint, SwipeDownToCancelHint } from '@/components/navigation/NavOverlayFrame';
import { VoiceWaveform } from '@/components/navigation/VoiceWaveform';
import { IconButton } from '@/components/theme/IconButton';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import type { HoldToTranscribePhase } from '@/hooks/useHoldToTranscribe';
import { useTheme } from '@/hooks/useTheme';
import type { CenterDrag } from '@/utils/centerButtonGesture';
import { voiceCaption, type VoiceCaptionSize, voiceCaptionSize } from '@/utils/voiceInput';
import type { VoiceLevelMeter } from '@/utils/voiceLevel';

const MAX_CAPTION_FONT_SCALE = 1.2;

const CAPTION_FONT_SIZE = {
  large: '3xl',
  medium: '2xl',
  small: 'xl',
} as const satisfies Record<VoiceCaptionSize, string>;

type VoiceListeningOverlayProps = {
  phase: Exclude<HoldToTranscribePhase, 'idle'>;
  locked: boolean;
  autoSends: boolean;
  drag: CenterDrag;
  onCancel: () => void;
  liveText: string;
  level: VoiceLevelMeter;
  buttonTop: number;
  canSwitchToCamera: boolean;
};

/**
 * What a hold that records looks like, inside `NavOverlayFrame`: the middle shows what is being
 * heard over a live waveform, and above the button it says where to slide. A locked hold shows a
 * cancel button instead, and the microphone below it has become the send button. The waveform and
 * the lock target take the theme's accent, like the microphone. The sideways hint gives its line to
 * the words once there are some, or a long dictation runs into the lock on a small screen.
 */
export function VoiceListeningOverlay({
  phase,
  locked,
  autoSends,
  drag,
  onCancel,
  liveText,
  level,
  buttonTop,
  canSwitchToCamera,
}: VoiceListeningOverlayProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useAppSafeAreaInsets();
  const caption = voiceCaption(liveText);
  const fontSize = theme.typography.fontSize[CAPTION_FONT_SIZE[voiceCaptionSize(caption)]];
  const finishing = phase === 'finishing';
  const hintGap = theme.spacing.padding.base;

  return (
    <View className="flex-1">
      <View
        className="flex-1 items-center justify-center gap-8 px-6"
        style={{ paddingTop: insets.top + hintGap }}
      >
        <View className="w-full items-center" style={{ opacity: finishing ? 0.35 : 1 }}>
          <VoiceWaveform level={level} running={!finishing} color={theme.colors.accent.primary} />
        </View>
        <Text
          accessibilityLiveRegion="polite"
          maxFontSizeMultiplier={MAX_CAPTION_FONT_SCALE}
          className="text-center font-semibold"
          style={{
            fontSize,
            lineHeight: Math.round(fontSize * theme.typography.lineHeight.tight),
            color: caption ? theme.colors.text.alwaysWhite : theme.colors.overlay.alwaysWhite70,
          }}
        >
          {caption || t('voiceInput.listening')}
        </Text>
      </View>
      <View
        className="items-center gap-4 px-6"
        style={{ paddingTop: hintGap, paddingBottom: buttonTop + hintGap }}
      >
        {finishing ? (
          <View className="flex-row items-center justify-center gap-2">
            <ActivityIndicator size="small" color={theme.colors.overlay.alwaysWhite70} />
            <OverlayHint text={t('voiceInput.overlay.finishing')} />
          </View>
        ) : null}
        {!finishing && locked ? (
          <>
            <View className="items-center gap-2">
              <IconButton
                icon={Trash2}
                size="lg"
                variant="media"
                accessibilityLabel={t('common.cancel')}
                onPress={onCancel}
              />
              <OverlayHint text={t('common.cancel')} />
            </View>
            <OverlayHint
              text={t(
                autoSends
                  ? 'voiceInput.overlay.lockedHintAutoSend'
                  : 'voiceInput.overlay.lockedHint'
              )}
            />
          </>
        ) : null}
        {!finishing && !locked ? (
          <View pointerEvents="none" className="items-center gap-4">
            <View className="items-center gap-2" style={{ opacity: 1 - drag.down }}>
              <View
                className="h-14 w-14 items-center justify-center rounded-full"
                style={{
                  backgroundColor:
                    drag.up >= 0.5 ? theme.colors.accent.primary : theme.colors.overlay.scrim60,
                  transform: [{ scale: 1 + drag.up * 0.3 }],
                }}
              >
                <Lock size={theme.iconSize.lg} color={theme.colors.text.alwaysWhite} />
              </View>
              <ChevronUp size={theme.iconSize.md} color={theme.colors.overlay.alwaysWhite70} />
              <OverlayHint text={t('voiceInput.overlay.slideUpToLock')} />
            </View>
            <OverlayHint text={t('voiceInput.overlay.releaseHint')} />
            {canSwitchToCamera && !caption ? (
              <OverlayHint text={t('voiceInput.overlay.swipeSideToCamera')} />
            ) : null}
            <SwipeDownToCancelHint progress={drag.down} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
