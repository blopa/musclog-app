import trainedHead from '@/data/voiceRouterHead.json';
import { VOICE_ACTION_TOOLS, type VoiceActionTool } from '@/utils/voiceCommand/types';

export type VoiceRouterLabel = VoiceActionTool | 'none';

export type VoiceRouterHead = {
  encoder: { prefix: string; gguf: string; ggufBytes: number; ggufSha256: string };
  classes: string[];
  weights: number[][];
  bias: number[];
  reference: { text: string; embedding: number[] };
};

export type VoiceRoute = { label: VoiceRouterLabel; probability: number };

export const VOICE_ROUTER_HEAD: VoiceRouterHead = trainedHead;

/** A longer command is cut here: the encoder reads 512 tokens, and the request comes first. */
export const VOICE_ROUTER_MAX_CHARS = 800;

export const VOICE_ROUTER_REFERENCE_MIN_COSINE = 0.99;

export function voiceRouterInput(sentence: string, head = VOICE_ROUTER_HEAD): string {
  return head.encoder.prefix + sentence.trim().slice(0, VOICE_ROUTER_MAX_CHARS);
}

function dot(a: readonly number[], b: readonly number[]): number {
  return a.reduce((sum, value, index) => sum + value * b[index], 0);
}

function unit(vector: readonly number[], size: number): number[] | null {
  if (vector.length !== size) {
    return null;
  }

  const length = Math.sqrt(dot(vector, vector));

  return Number.isFinite(length) && length > 0 ? vector.map((value) => value / length) : null;
}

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

export function routeFromEmbedding(
  embedding: readonly number[],
  head = VOICE_ROUTER_HEAD
): VoiceRoute | null {
  const x = unit(embedding, head.weights[0]?.length ?? 0);
  if (!x) {
    return null;
  }

  const scores = head.weights.map((row, index) => dot(row, x) + head.bias[index]);
  const highest = Math.max(...scores);
  const shares = scores.map((score) => Math.exp(score - highest));
  const best = scores.indexOf(highest);
  const label = head.classes[best];
  if (label === undefined || !isLabel(label)) {
    return null;
  }

  return { label, probability: shares[best] / shares.reduce((sum, share) => sum + share, 0) };
}
