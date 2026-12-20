import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { WeeklyReviewService } from '@/database/services/WeeklyReviewService';
import { readTrainingWeek } from '@/services/coachSnapshot';
import { attempt } from '@/utils/attempt';
import { localDayStartMs } from '@/utils/calendarDate';
import { bothForms } from '@/utils/coachContext/contextSources';
import { formatReviewState, type ReviewComeback } from '@/utils/coachContext/formatReviewState';
import type { Retriever } from '@/utils/coachContext/types';
import {
  comebackDuration,
  comebackPhase,
  comebackWeek,
  currentWorkoutRamp,
} from '@/utils/comeback/comebackProgram';

async function readComeback(now: Date): Promise<ReviewComeback | null> {
  const state = await SettingsService.get(SETTINGS.comebackState);
  const today = localDayStartMs(now);
  const phase = comebackPhase(state, today);
  if (phase === 'none' || phase === 'maintenance' || phase === 'ended') {
    return null;
  }

  return {
    phase,
    week: comebackWeek(state),
    rampWeeks: comebackDuration(state),
    ramp: currentWorkoutRamp(state, today),
  };
}

export const retrieveReviewState: Retriever = async (request) => {
  const [trainingWeek, reviewWaiting, comeback] = await Promise.all([
    attempt('reviewState.trainingWeek', () => readTrainingWeek(request.now), null),
    attempt(
      'reviewState.weeklyReview',
      async () => (await WeeklyReviewService.loadStatus(request.now)).ready,
      false
    ),
    attempt('reviewState.comeback', () => readComeback(request.now), null),
  ]);

  const text = formatReviewState({ trainingWeek, reviewWaiting, comeback });

  return text ? { ...text, sources: bothForms({ kind: 'weeklyReview' }) } : null;
};
