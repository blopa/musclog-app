import { useHasCamera } from '@/components/CameraView';
import { type NavCenterAction, type ResolvedNavCenterAction } from '@/constants/settings';
import { useSettings } from '@/hooks/useSettings';
import { useSpeechAvailability } from '@/hooks/useSpeechAvailability';
import { isSpeechReady, type SpeechAvailability } from '@/utils/speechAvailability';
import { resolveNavCenterAction } from '@/utils/voiceInput';

export type NavCenterActionState = {
  choice: NavCenterAction;
  resolved: ResolvedNavCenterAction | null;
  hasCamera: boolean;
  voiceReady: boolean;
  speechAvailability: SpeechAvailability;
};

export function useNavCenterAction(): NavCenterActionState {
  const { navCenterAction, trackingFocus, isAiConfigured } = useSettings();
  const hasCamera = useHasCamera();
  const speechAvailability = useSpeechAvailability();
  const voiceReady = isSpeechReady(speechAvailability);

  return {
    choice: navCenterAction,
    resolved: resolveNavCenterAction(navCenterAction, {
      hasCamera,
      focus: trackingFocus,
      voiceCommandsReady: voiceReady && isAiConfigured,
    }),
    hasCamera,
    voiceReady,
    speechAvailability,
  };
}
