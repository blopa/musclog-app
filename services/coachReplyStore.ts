import type { ConversationContext } from '@/constants/chat';
import type ChatMessage from '@/database/models/ChatMessage';
import type { CoachFeedbackKind } from '@/services/coachFeedback';
import { createListeners } from '@/utils/createListeners';

export type CoachReplyKind = 'chat' | 'analyzeProgress' | 'nutritionCheck' | CoachFeedbackKind;

export type CoachReplySnapshot = {
  jobId: string;
  context: ConversationContext;
  text: string;
  startedAt: number;
  phase?: 'reviewing';
};

export type CoachReplyEvent =
  | { type: 'sent'; context: ConversationContext; record: ChatMessage }
  | {
      type: 'saved';
      context: ConversationContext;
      record: ChatMessage;
      viewed: boolean;
      consumedIntention: boolean;
    }
  | {
      type: 'failed';
      context: ConversationContext;
      kind: CoachReplyKind;
      userRecordId?: string;
      restoredText?: string;
      error: unknown;
      fallbackMessage: string;
    };

let snapshot: CoachReplySnapshot | null = null;
let activeJobId: string | null = null;
const { subscribe: subscribeSnapshot, notify: notifySnapshot } = createListeners();
const eventListeners = new Set<(event: CoachReplyEvent) => void>();
const viewers = new Map<ConversationContext, number>();

export function setCoachReplySnapshot(next: CoachReplySnapshot | null) {
  snapshot = next;
  notifySnapshot();
}

export const subscribeCoachReply = subscribeSnapshot;

export function getCoachReplySnapshot(): CoachReplySnapshot | null {
  return snapshot;
}

export function getActiveCoachReplyId(): string | null {
  return activeJobId;
}

export function setActiveCoachReplyId(jobId: string | null) {
  activeJobId = jobId;
}

export function isCoachReplyBusy(): boolean {
  return activeJobId !== null;
}

export function subscribeCoachReplyEvents(listener: (event: CoachReplyEvent) => void): () => void {
  eventListeners.add(listener);

  return () => {
    eventListeners.delete(listener);
  };
}

export function emitCoachReplyEvent(event: CoachReplyEvent) {
  eventListeners.forEach((listener) => listener(event));
}

export function registerCoachReplyViewer(context: ConversationContext): () => void {
  viewers.set(context, (viewers.get(context) ?? 0) + 1);

  return () => {
    viewers.set(context, Math.max(0, (viewers.get(context) ?? 1) - 1));
  };
}

export function isCoachReplyViewed(context: ConversationContext): boolean {
  return (viewers.get(context) ?? 0) > 0;
}
