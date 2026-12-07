import type { FlowRunner } from '@/tests/layoutAudit/flowKit';
import { comebackFlow } from '@/tests/layoutAudit/flows/comeback';
import { cycleFlow } from '@/tests/layoutAudit/flows/cycle';
import { devicesFlow } from '@/tests/layoutAudit/flows/devices';
import { diaryFlow } from '@/tests/layoutAudit/flows/diary';
import { weeklyReviewFlow } from '@/tests/layoutAudit/flows/weeklyReview';
import { whatsNewFlow } from '@/tests/layoutAudit/flows/whatsNew';
import { workoutFlow } from '@/tests/layoutAudit/flows/workout';

export const FLOW_RUNNERS: Record<string, FlowRunner> = {
  workout: workoutFlow,
  'whats-new': whatsNewFlow,
  'weekly-review-flow': weeklyReviewFlow,
  'comeback-flow': comebackFlow,
  diary: diaryFlow,
  'cycle-flow': cycleFlow,
  'devices-flow': devicesFlow,
};
