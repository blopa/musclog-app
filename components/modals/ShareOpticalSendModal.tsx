import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type NutritionLog from '@/database/models/NutritionLog';
import type { WorkoutExportTarget } from '@/database/services/WorkoutExportService';
import { buildFoodSharePayload } from '@/database/share/buildFoodShare';
import { buildLoggedMealSharePayload } from '@/database/share/buildLoggedMealShare';
import { buildMealSharePayload } from '@/database/share/buildMealShare';
import { buildNutritionDaySharePayload } from '@/database/share/buildNutritionDayShare';
import { buildWorkoutSharePayload } from '@/database/share/buildWorkoutShare';
import { MusclogShareError } from '@/utils/share/shareEnvelope';
import type { SharePhotoOutcome } from '@/utils/share/shareSenderPayload';

import { OpticalSendModal } from './OpticalSendModal';

export type ShareSendTarget =
  | { kind: 'food'; foodId: string; hasImage: boolean }
  | { kind: 'meal'; mealId: string; hasImage: boolean }
  | { kind: 'loggedMeal'; logs: NutritionLog[]; name: string }
  | { kind: 'nutritionDay'; logs: NutritionLog[]; dayKey: string }
  | { kind: 'workout'; target: WorkoutExportTarget; hasImage: boolean };

const SHARE_COPY_KEYS = {
  food: {
    instructions: 'opticalTransfer.share.sendFoodInstructions',
    readyTitle: 'opticalTransfer.share.sendFoodReadyTitle',
    title: 'opticalTransfer.share.sendFoodTitle',
  },
  loggedMeal: {
    instructions: 'opticalTransfer.share.sendMealInstructions',
    readyTitle: 'opticalTransfer.share.sendMealReadyTitle',
    title: 'opticalTransfer.share.sendMealTitle',
  },
  meal: {
    instructions: 'opticalTransfer.share.sendMealInstructions',
    readyTitle: 'opticalTransfer.share.sendMealReadyTitle',
    title: 'opticalTransfer.share.sendMealTitle',
  },
  nutritionDay: {
    instructions: 'opticalTransfer.share.sendDayInstructions',
    readyTitle: 'opticalTransfer.share.sendDayReadyTitle',
    title: 'opticalTransfer.share.sendDayTitle',
  },
  workout: {
    instructions: 'opticalTransfer.workoutShare.sendInstructions',
    readyTitle: 'opticalTransfer.workoutShare.readyTitle',
    title: 'opticalTransfer.workoutShare.sendTitle',
  },
} as const satisfies Record<
  ShareSendTarget['kind'],
  { title: string; readyTitle: string; instructions: string }
>;

const SHARE_PHOTO_NOTICE = {
  embedded: { labelKey: 'opticalTransfer.share.photoEmbedded' },
  linked: { labelKey: 'opticalTransfer.share.photoLinked' },
  none: undefined,
  unavailable: { labelKey: 'opticalTransfer.share.photoUnavailable' },
} as const satisfies Record<SharePhotoOutcome, undefined | { labelKey: string }>;

function targetHasImage(target: ShareSendTarget): boolean {
  return target.kind === 'food' || target.kind === 'meal' || target.kind === 'workout'
    ? target.hasImage
    : false;
}

function buildTargetPayload(target: ShareSendTarget, includeImage: boolean) {
  switch (target.kind) {
    case 'food':
      return buildFoodSharePayload(target.foodId, { includeImage });
    case 'meal':
      return buildMealSharePayload(target.mealId, { includeImage });
    case 'loggedMeal':
      return buildLoggedMealSharePayload(target.logs, { name: target.name });
    case 'nutritionDay':
      return buildNutritionDaySharePayload(target.logs, { dayKey: target.dayKey });
    case 'workout':
      return buildWorkoutSharePayload(target.target, { includeImage });
  }
}

interface ShareOpticalSendModalProps {
  visible: boolean;
  onClose: () => void;
  target: ShareSendTarget;
}

export function ShareOpticalSendModal({ visible, onClose, target }: ShareOpticalSendModalProps) {
  const { t } = useTranslation();

  const [photo, setPhoto] = useState<SharePhotoOutcome>('none');
  const buildGeneration = useRef(0);

  const build = useCallback(
    async ({ includeImage }: { includeImage: boolean }) => {
      const generation = ++buildGeneration.current;
      try {
        const payload = await buildTargetPayload(target, includeImage);
        if (buildGeneration.current === generation) {
          setPhoto(payload.photo);
        }

        return payload;
      } catch (error) {
        if (error instanceof MusclogShareError && error.code === 'no-ingredients') {
          throw new Error(t('opticalTransfer.share.noIngredients'));
        }

        throw error;
      }
    },
    [target, t]
  );

  const copy = SHARE_COPY_KEYS[target.kind];
  const labels = useMemo(
    () => ({
      buildingStep: t('opticalTransfer.share.buildingStep'),
      instructions: t(copy.instructions),
      readyTitle: t(copy.readyTitle),
      title: t(copy.title),
    }),
    [copy, t]
  );

  const notice = SHARE_PHOTO_NOTICE[photo];

  return (
    <OpticalSendModal
      buildPayload={build}
      copy={labels}
      hasPhoto={targetHasImage(target)}
      onClose={onClose}
      photoNotice={notice ? t(notice.labelKey) : undefined}
      visible={visible}
    />
  );
}
