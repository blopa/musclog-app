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
  if (envelope.kind === 'food' || envelope.kind === 'meal') {
    return { kind: 'ready', envelope };
  }

  return { kind: 'failed', failure: envelope.kind === 'nutritionDay' ? 'dayByLink' : 'damaged' };
}

export function screenForError(error: unknown): ShareLinkScreen {
  const tooNew =
    error instanceof MusclogShareError &&
    (error.code === 'unsupported-envelope' ||
      error.code === 'unsupported-kind' ||
      error.code === 'unsupported-kind-version');
  return { kind: 'failed', failure: tooNew ? 'tooNew' : 'damaged' };
}
