import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { useSettings } from '@/hooks/useSettings';
import { providerPolicyFor, voiceToolLimit } from '@/utils/providerPolicy';

export type VoiceToolLimit = {
  max: number | undefined;
  nativeModel: boolean;
};

export function useVoiceToolLimit(): VoiceToolLimit {
  const { aiProvider } = useSettings();
  const { capabilities } = useOnDeviceStatus();

  if (!aiProvider) {
    return { max: undefined, nativeModel: false };
  }

  const policy = providerPolicyFor({
    provider: aiProvider,
    engine: capabilities.engine,
    textModel: capabilities.textModel,
    voiceRouter: capabilities.voiceRouter,
  });

  return { max: voiceToolLimit(policy), nativeModel: Boolean(policy.nativeToolCalls) };
}
