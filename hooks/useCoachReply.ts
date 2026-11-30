import { useSyncExternalStore } from 'react';

import {
  type CoachReplySnapshot,
  getCoachReplySnapshot,
  subscribeCoachReply,
} from '@/services/coachReplyStore';

export function useCoachReply(): CoachReplySnapshot | null {
  return useSyncExternalStore(subscribeCoachReply, getCoachReplySnapshot, getCoachReplySnapshot);
}
