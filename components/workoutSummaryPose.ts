import type { LoggyPoseName } from '@/components/LoggyPose';

export const SUMMARY_POSE_HEIGHT = 176;

export function summaryPoseFor(personalRecords: number): LoggyPoseName {
  return personalRecords > 0 ? 'trophy' : 'celebrating';
}
