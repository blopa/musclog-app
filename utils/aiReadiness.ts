import type { AiProviderKind } from '@/constants/ai';
import type { OnDeviceStatus } from '@/utils/onDeviceStatus';

export type AiReadiness = 'ready' | 'notConfigured' | 'localNotReady';

export function aiReadiness({
  isAiConfigured,
  aiProvider,
  onDeviceState,
}: {
  isAiConfigured: boolean;
  aiProvider: AiProviderKind | null;
  onDeviceState: OnDeviceStatus['state'];
}): AiReadiness {
  if (!isAiConfigured) {
    return 'notConfigured';
  }

  return aiProvider === 'on-device' && onDeviceState !== 'ready' ? 'localNotReady' : 'ready';
}
