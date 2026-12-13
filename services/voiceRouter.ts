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

/** Required inline, so importing this file never loads llama.rn. */
function runtime(): typeof import('@/services/localModels/llamaRuntime') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@/services/localModels/llamaRuntime');
}

let referenceMatches: boolean | null = null;

export async function embedVoiceSentence(sentence: string): Promise<number[] | null> {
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

    return embedding;
  } catch (error) {
    handleError(error, 'voiceRouter.route', { showSnackbar: false });

    return null;
  }
}

export async function routeVoiceSentence(sentence: string): Promise<VoiceRoute | null> {
  const embedding = await embedVoiceSentence(sentence);

  return embedding ? routeFromEmbedding(embedding) : null;
}

export function resetVoiceRouterForTests() {
  referenceMatches = null;
}
