import { ChevronUp, Lock, Trash2 } from 'lucide-react-native';
import { IconButton } from 'platework/src/components/IconButton';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import {
  NavOverlayTarget,
  OverlayHint,
  SwipeDownToCancelHint,
} from '@/components/navigation/NavOverlayFrame';
import { VoiceWaveform } from '@/components/navigation/VoiceWaveform';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import type { HoldToTranscribePhase } from '@/hooks/useHoldToTranscribe';
import { useTheme } from '@/hooks/useTheme';
import type { CenterDrag } from '@/utils/centerButtonGesture';
import { voiceCaption, type VoiceCaptionSize, voiceCaptionSize } from '@/utils/voiceInput';
import type { VoiceLevelMeter } from '@/utils/voiceLevel';

const MAX_CAPTION_FONT_SCALE = 1.2;

const LOCK_TARGET_SIZE = 56;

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
 * cancel button instead, and the microphone below it has become the send button. The sideways hint
 * gives its line to the words once there are some, or a long dictation runs into the lock on a small
 * screen.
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
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const insets = useAppSafeAreaInsets();
  const caption = voiceCaption(liveText);
  const fontSize = theme.typography.fontSize[CAPTION_FONT_SIZE[voiceCaptionSize(caption)]];
  const finishing = phase === 'finishing';
  const hintGap = theme.spacing.padding.base;
  const { skin } = theme;
  const plated = isPlated(skin);
  const captionInk = plated ? skin.tones.dark.ink : theme.colors.text.alwaysWhite;
  const idleInk = plated ? skin.tones.cyan.fill : theme.colors.overlay.alwaysWhite70;
  const lockHighlighted = drag.up >= 0.5;
  const voiceDisplay = (
    <>
      <View className="w-full items-center" style={{ opacity: finishing ? 0.35 : 1 }}>
        <VoiceWaveform
          level={level}
          running={!finishing}
          color={plated ? skin.tones.cyan.fill : theme.colors.accent.primary}
          squared={plated}
        />
      </View>
      <Text
        accessibilityLiveRegion="polite"
        maxFontSizeMultiplier={MAX_CAPTION_FONT_SCALE}
        className={plated && !caption ? 'text-center' : 'text-center font-semibold'}
        style={[
          {
            fontSize,
            lineHeight: Math.round(fontSize * theme.typography.lineHeight.tight),
            color: caption ? captionInk : idleInk,
          },
          !caption && displayFont,
        ]}
      >
        {caption || t('voiceInput.listening')}
      </Text>
    </>
  );

  return (
    <View className="flex-1">
      <View
        className="flex-1 items-center justify-center gap-8 px-6"
        style={{ paddingTop: insets.top + hintGap }}
      >
        {plated ? (
          <SkinSurface
            tone="dark"
            plateTone="pink"
            outline="strong"
            outlineColor={skin.tones.cyan.fill}
            tier="slab"
            className="w-full max-w-md"
            faceClassName="items-center gap-3 px-4 py-4"
          >
            {voiceDisplay}
          </SkinSurface>
        ) : (
          voiceDisplay
        )}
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
              <NavOverlayTarget
                icon={Lock}
                size={LOCK_TARGET_SIZE}
                iconSize={theme.iconSize.lg}
                progress={drag.up}
                highlighted={lockHighlighted}
                tone={lockHighlighted ? 'primary' : 'lilac'}
                flatIconColor={
                  lockHighlighted ? theme.colors.text.onAccent : theme.colors.text.alwaysWhite
                }
              />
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
