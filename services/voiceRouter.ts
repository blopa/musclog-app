/**
 * Picks the voice tool for a spoken sentence with the router on this phone. The sentence is read on
 * the device and is never logged.
 */
import { Platform } from 'react-native';

import { reportAiEvent } from '@/utils/aiTelemetry';
import { handleError } from '@/utils/handleError';
import {
  matchesVoiceRouterReference,
  routeFromEmbedding,
  VOICE_ROUTER_HEAD,
  type VoiceRoute,
  voiceRouterInput,
} from '@/utils/voiceCommand/router';
import type { VoiceActionTool } from '@/utils/voiceCommand/types';

/** Required inline, so importing this file never loads llama.rn. */
function runtime(): typeof import('@/services/localModels/llamaRuntime') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@/services/localModels/llamaRuntime');
}

/** Whether the encoder gives the numbers it was trained with; null until checked, once per run. */
let referenceMatches: boolean | null = null;

/**
 * The router's choice for a sentence, or null when it cannot make one (not installed, failed to run,
 * or its numbers differ from the trained ones): the caller then asks the language model, as it did
 * before there was a router. Never rejects.
 */
export async function routeVoiceSentence(
  sentence: string,
  offered?: readonly VoiceActionTool[]
): Promise<VoiceRoute | null> {
  if (referenceMatches === false) {
    return null;
  }

  try {
    const check = referenceMatches === null;
    const inputs = [voiceRouterInput(sentence)];
    if (check) {
      inputs.push(voiceRouterInput(VOICE_ROUTER_HEAD.reference.text));
    }

    const [embedding, reference] = (await runtime().embedWithVoiceRouter(inputs)) ?? [];
    if (!embedding) {
      return null;
    }

    if (check) {
      referenceMatches = matchesVoiceRouterReference(reference ?? []);
      if (!referenceMatches) {
        reportAiEvent('voice-router-mismatch', { platform: Platform.OS });

        return null;
      }
    }

    return routeFromEmbedding(
      embedding,
      VOICE_ROUTER_HEAD,
      offered ? [...offered, 'none'] : undefined
    );
  } catch (error) {
    void handleError(error, 'voiceRouter.route', { showSnackbar: false });

    return null;
  }
}

/** Test seam: forget the reference check. */
export function resetVoiceRouterForTests() {
  referenceMatches = null;
}
