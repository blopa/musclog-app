import encoderRecord from '@/data/voiceRouterModel.json';
import { type CoachContextHead, parseCoachContextHead } from '@/utils/coachContext/head';

let cached: CoachContextHead | null | undefined;

export function loadCoachContextHead(): CoachContextHead | null {
  if (cached === undefined) {
    cached = parseCoachContextHead(require('@/data/coachContextHead.json'), encoderRecord.sha256);
  }

  return cached;
}

export function setCoachContextHeadForTests(head: CoachContextHead | null | undefined): void {
  cached = head;
}
