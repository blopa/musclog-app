import type { Theme } from '@/theme';
import type { DietQualityBand } from '@/utils/dietQuality/types';
import type { TrainingBalanceBand } from '@/utils/trainingBalance/types';

export function getBandToneColor(
  band: DietQualityBand | TrainingBalanceBand,
  theme: Theme
): string {
  switch (band) {
    case 'strong':
      return theme.colors.status.success;
    case 'solid':
      return theme.colors.accent.primary;
    case 'moderate':
      return theme.colors.status.info;
    case 'diversify':
    case 'focused':
      return theme.colors.text.secondary;
  }
}
