import type { ComebackState } from '@/utils/comeback/comebackState';
import { comebackEffect } from '@/utils/trainingBalance/comebackWindow';
import { scoreTrainingBalance } from '@/utils/trainingBalance/scoreTrainingBalance';
import type {
  TrainingBalanceData,
  TrainingBalanceGroup,
  TrainingBalanceSummary,
} from '@/utils/trainingBalance/types';

export function summarizeTrainingBalance(
  data: TrainingBalanceData,
  {
    comeback,
    excludedGroups,
  }: { comeback: ComebackState; excludedGroups: readonly TrainingBalanceGroup[] }
): TrainingBalanceSummary {
  const { easingBackIn, window } = comebackEffect(comeback, data.now);

  return scoreTrainingBalance({
    sets: data.sets,
    cardio: data.cardio,
    excludedWindows: window ? [...data.lighterWindows, window] : data.lighterWindows,
    easingBackIn,
    excludedGroups,
    experience: data.experience,
    cutWindows: data.cutWindows,
    now: data.now,
  });
}
