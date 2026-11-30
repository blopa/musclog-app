import { PROVIDER_NAME_KEYS } from '@/components/aiOnboarding/providerNames';
import type { AiProviderKind } from '@/constants/ai';

export type CoachStatusTone = 'online' | 'offline' | 'onDevice';

export interface CoachStatusBadge {
  tone: CoachStatusTone;
  labelKey: string;
}

export function coachStatusBadge(
  provider: AiProviderKind | null,
  isConnected: boolean
): CoachStatusBadge {
  if (provider === 'on-device') {
    return { tone: 'onDevice', labelKey: 'coach.statusOnDevice' };
  }

  if (!isConnected) {
    return { tone: 'offline', labelKey: 'coach.statusOffline' };
  }

  return { tone: 'online', labelKey: provider ? PROVIDER_NAME_KEYS[provider] : 'coach.status' };
}
