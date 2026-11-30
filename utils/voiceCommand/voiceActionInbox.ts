import { createListeners } from '@/utils/createListeners';
import type { VoiceAction, VoiceActionKind } from '@/utils/voiceCommand/types';

let pending: VoiceAction | null = null;
const { subscribe, notify } = createListeners();

export function setPendingVoiceAction(action: VoiceAction | null) {
  pending = action;
  notify();
}

export const subscribePendingVoiceAction = subscribe;

function isOfKind<K extends VoiceActionKind>(
  action: VoiceAction,
  kinds: readonly K[]
): action is Extract<VoiceAction, { kind: K }> {
  return kinds.some((kind) => kind === action.kind);
}

export function takePendingVoiceAction<K extends VoiceActionKind>(
  kinds: readonly K[]
): Extract<VoiceAction, { kind: K }> | null {
  const action = pending;
  if (!action || !isOfKind(action, kinds)) {
    return null;
  }

  pending = null;

  return action;
}
