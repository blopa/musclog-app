import type { TFunction } from 'i18next';

import type { ShareImportResult } from '@/database/share/importShareEnvelope';
import type { MusclogShareEnvelope } from '@/utils/share/shareEnvelope';

export interface ShareSavedSentence {
  detail?: string;
  title: string;
}

export interface ShareSavedSentenceContext {
  envelope: MusclogShareEnvelope;
  formatInteger: (value: number) => string;
  result: ShareImportResult;
  t: TFunction;
}

export function shareSavedSentence({
  envelope,
  formatInteger,
  result,
  t,
}: ShareSavedSentenceContext): ShareSavedSentence {
  switch (envelope.kind) {
    case 'food':
      return {
        title: t(
          result.reused.some((item) => item.table === 'foods')
            ? 'opticalTransfer.share.savedFoodExisted'
            : 'opticalTransfer.share.savedFoodTitle'
        ),
      };

    case 'meal': {
      const reusedFoods = result.reused.filter((item) => item.table === 'foods').length;

      return {
        detail:
          reusedFoods > 0
            ? t('opticalTransfer.share.savedReusedFoods', { count: reusedFoods })
            : undefined,
        title: t('opticalTransfer.share.savedTitle'),
      };
    }

    case 'workout':
      return { title: t('opticalTransfer.workoutShare.savedWorkout') };

    case 'workoutPlan':
      return { title: t('opticalTransfer.workoutShare.savedPlan') };

    case 'nutritionDay': {
      const added = formatInteger(envelope.summary.entries.length);

      return {
        detail:
          result.replaced > 0
            ? t('opticalTransfer.share.savedDayReplaced', {
                added,
                replaced: formatInteger(result.replaced),
              })
            : t('opticalTransfer.share.savedDayAdded', { added }),
        title: t('opticalTransfer.share.savedDayTitle'),
      };
    }
  }
}
