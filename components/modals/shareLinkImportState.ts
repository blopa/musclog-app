import {
  type FoodShareEnvelope,
  type MealShareEnvelope,
  type MusclogShareEnvelope,
  MusclogShareError,
} from '@/utils/share/shareEnvelope';

export type ShareLinkFailure = 'damaged' | 'tooNew' | 'dayByLink';

export const SHARE_LINK_FAILURE_KEYS = {
  damaged: 'food.shareLink.damaged',
  dayByLink: 'food.shareLink.dayByLink',
  tooNew: 'food.shareLink.tooNew',
} as const satisfies Record<ShareLinkFailure, string>;

export type ShareLinkScreen =
  | { kind: 'reading' }
  | { kind: 'ready'; envelope: FoodShareEnvelope | MealShareEnvelope }
  | { kind: 'failed'; failure: ShareLinkFailure };

export function screenForEnvelope(envelope: MusclogShareEnvelope): ShareLinkScreen {
  return envelope.kind === 'nutritionDay'
    ? { kind: 'failed', failure: 'dayByLink' }
    : { kind: 'ready', envelope };
}

export function screenForError(error: unknown): ShareLinkScreen {
  const tooNew =
    error instanceof MusclogShareError &&
    (error.code === 'unsupported-envelope' || error.code === 'unsupported-kind');
  return { kind: 'failed', failure: tooNew ? 'tooNew' : 'damaged' };
}
