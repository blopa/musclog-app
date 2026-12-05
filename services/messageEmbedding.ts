import { Platform } from 'react-native';

import { reportAiEvent } from '@/utils/aiTelemetry';
import { handleError } from '@/utils/handleError';
import {
  matchesVoiceRouterReference,
  VOICE_ROUTER_HEAD,
  voiceRouterInput,
} from '@/utils/voiceCommand/router';

/** Required inline, so importing this file never loads llama.rn. */
function runtime(): typeof import('@/services/localModels/llamaRuntime') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@/services/localModels/llamaRuntime');
}

const CACHE_SIZE = 4;

type Embedding = readonly number[] | null;

const cache = new Map<string, Promise<Embedding>>();
let referenceMatches: boolean | null = null;

async function embedText(text: string): Promise<Embedding> {
  try {
    const check = referenceMatches === null;
    const inputs = [voiceRouterInput(text)];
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
    void handleError(error, 'messageEmbedding.embed', { showSnackbar: false });

    return null;
  }
}

function remember(text: string, pending: Promise<Embedding>) {
  cache.set(text, pending);
  if (cache.size > CACHE_SIZE) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
}

export async function embedMessage(text: string): Promise<readonly number[] | null> {
  if (referenceMatches === false) {
    return null;
  }

  const cached = cache.get(text);
  if (cached) {
    return cached;
  }

  const pending = embedText(text).then((embedding) => {
    if (embedding === null && cache.get(text) === pending) {
      cache.delete(text);
    }

    return embedding;
  });
  remember(text, pending);

  return pending;
}

export function resetMessageEmbeddingForTests(): void {
  cache.clear();
  referenceMatches = null;
}
