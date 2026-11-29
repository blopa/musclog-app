import trainedHead from '@/data/voiceRouterHead.json';
import { VOICE_ACTION_TOOLS, type VoiceActionTool } from '@/utils/voiceCommand/types';

/**
 * The voice router's maths. One linear layer over a sentence encoder's output picks the tool a
 * spoken command asks for. Pure. The layer, and what the encoder has to be fed, come from
 * `data/voiceRouterHead.json`, written by `tiny-decision-model/training/train.sh`.
 */

/** A tool, or `none`: nothing was asked for. */
export type VoiceRouterLabel = VoiceActionTool | 'none';

export type VoiceRouterHead = {
  /** The model file the layer was trained on, and the text put before every sentence. */
  encoder: { prefix: string; gguf: string; ggufBytes: number; ggufSha256: string };
  /** One label per row of `weights` and per entry of `bias`. */
  classes: string[];
  weights: number[][];
  bias: number[];
  /** A sentence and what the training machine's encoder made of it. */
  reference: { text: string; embedding: number[] };
};

export type VoiceRoute = { label: VoiceRouterLabel; probability: number };

export const VOICE_ROUTER_HEAD: VoiceRouterHead = trainedHead;

/** A longer command is cut here: the encoder reads 512 tokens, and the request comes first. */
export const VOICE_ROUTER_MAX_CHARS = 800;

/** Less alike than this, and the numbers are not the ones the layer was trained on. */
export const VOICE_ROUTER_REFERENCE_MIN_COSINE = 0.99;

/** What the encoder is given for a sentence. */
export function voiceRouterInput(sentence: string, head = VOICE_ROUTER_HEAD): string {
  return head.encoder.prefix + sentence.trim().slice(0, VOICE_ROUTER_MAX_CHARS);
}

function dot(a: readonly number[], b: readonly number[]): number {
  return a.reduce((sum, value, index) => sum + value * b[index], 0);
}

/** The vector at length one, or null for one of the wrong size, of zeros or with a non-number. */
function unit(vector: readonly number[], size: number): number[] | null {
  if (vector.length !== size) {
    return null;
  }

  const length = Math.sqrt(dot(vector, vector));

  return Number.isFinite(length) && length > 0 ? vector.map((value) => value / length) : null;
}

/** Whether this encoder reads the reference sentence as the training machine's did. */
export function matchesVoiceRouterReference(
  embedding: readonly number[],
  head = VOICE_ROUTER_HEAD
): boolean {
  const size = head.reference.embedding.length;
  const here = unit(embedding, size);
  const trained = unit(head.reference.embedding, size);

  return (
    here !== null && trained !== null && dot(here, trained) >= VOICE_ROUTER_REFERENCE_MIN_COSINE
  );
}

function isLabel(value: string): value is VoiceRouterLabel {
  return value === 'none' || VOICE_ACTION_TOOLS.some((tool) => tool === value);
}

/**
 * The most probable label for an encoded sentence, or null for an embedding or a layer that cannot
 * be used. There is no confidence cut-off: nothing a voice command opens is saved without a tap,
 * and in the benchmark a cut-off of 0.5 changed almost nothing.
 */
export function routeFromEmbedding(
  embedding: readonly number[],
  head = VOICE_ROUTER_HEAD,
  allowedLabels?: readonly VoiceRouterLabel[]
): VoiceRoute | null {
  const x = unit(embedding, head.weights[0]?.length ?? 0);
  if (!x) {
    return null;
  }

  const allowed = allowedLabels ? new Set<string>(allowedLabels) : null;
  const candidates: number[] = [];
  for (let index = 0; index < head.classes.length; index++) {
    if (
      index < head.weights.length &&
      index < head.bias.length &&
      (!allowed || allowed.has(head.classes[index]))
    ) {
      candidates.push(index);
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  const scores = candidates.map((index) => dot(head.weights[index], x) + head.bias[index]);
  const highest = Math.max(...scores);
  // Softmax, shifted by the highest score so no exponential overflows.
  const shares = scores.map((score) => Math.exp(score - highest));
  const bestOffset = scores.indexOf(highest);
  const label = head.classes[candidates[bestOffset]];
  if (label === undefined || !isLabel(label)) {
    return null;
  }

  return { label, probability: shares[bestOffset] / shares.reduce((sum, share) => sum + share, 0) };
}
