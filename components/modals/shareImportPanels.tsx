import type { TFunction } from 'i18next';
import { Button } from 'platework/src/components/Button';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { FoodShareReview } from '@/components/optical/FoodShareReview';
import { MealShareReview } from '@/components/optical/MealShareReview';
import { NutritionDayShareReview } from '@/components/optical/NutritionDayShareReview';
import { ShareSavedView } from '@/components/optical/ShareSavedView';
import { WorkoutShareReview } from '@/components/planReview/WorkoutShareReview';
import type { ShareImportRequest, ShareImportResult } from '@/database/share/importShareEnvelope';
import type {
  DayShareEditHandler,
  FoodShareEditHandler,
  MealShareEditHandler,
  ShareEdit,
  ShareEnvelopeChange,
  ShareEnvelopeEditHandler,
} from '@/hooks/useShareEdit';
import type { MusclogShareEnvelope } from '@/utils/share/shareEnvelope';

import { shareSavedSentence } from './shareSavedSentence';

export interface ShareImportPanelContext {
  envelope: MusclogShareEnvelope;
  formatInteger: (value: number) => string;
  onRequestReplaceDay?: (request: ShareImportRequest) => void;
  onSave: (request: ShareImportRequest) => void;
  localExerciseIds?: string[];
  localFoodIds?: string[];
  onEdit?: ShareEnvelopeEditHandler;
  onEditMealShare?: MealShareEditHandler;
  onEditFoodShare?: FoodShareEditHandler;
  onEditDayShare?: DayShareEditHandler;
  onEditShare?: ShareEdit;
  result?: ShareImportResult;
  t: TFunction;
}

export interface ShareImportPanelContent {
  actions: ReactNode;
  preview: ReactNode;
  saved?: ReactNode;
  savingMessage: string;
}

const ignoreEdit = () => undefined;

function kindEditHandler<K extends ShareEnvelopeChange['kind']>(
  onEdit: ShareEnvelopeEditHandler | undefined,
  kind: K,
  legacy: ((change: Extract<ShareEnvelopeChange, { kind: K }>['change']) => void) | undefined
) {
  if (onEdit) {
    return (change: Extract<ShareEnvelopeChange, { kind: K }>['change']) =>
      onEdit({ kind, change } as Extract<ShareEnvelopeChange, { kind: K }>);
  }

  return legacy;
}

export function resolveShareImportPanel(context: ShareImportPanelContext): ShareImportPanelContent {
  const { envelope, formatInteger, onRequestReplaceDay, onSave, result, t } = context;
  const { localExerciseIds, localFoodIds, onEdit } = context;
  const { onEditMealShare, onEditShare, onEditFoodShare, onEditDayShare } = context;
  const saved = result ? (
    <ShareSavedView
      envelope={envelope}
      sentence={shareSavedSentence({ envelope, formatInteger, result, t })}
    />
  ) : undefined;

  switch (envelope.kind) {
    case 'food': {
      const usingOwnFood = localFoodIds?.includes(String(envelope.rootId)) ?? false;
      const foodEdit = kindEditHandler(onEdit, 'food', onEditFoodShare);

      return {
        actions: (
          <Button
            label={t(
              usingOwnFood
                ? 'opticalTransfer.share.keepOwnFood'
                : 'opticalTransfer.share.saveToMyFoods'
            )}
            onPress={() => onSave({ envelope, localFoodIds })}
            size="sm"
            variant="accent"
            width="full"
          />
        ),
        preview: (
          <FoodShareReview
            envelope={envelope}
            onEdit={foodEdit ?? ignoreEdit}
            usingOwnFood={usingOwnFood}
            readOnly={Boolean(result) || !foodEdit}
          />
        ),
        saved,
        savingMessage: t('opticalTransfer.share.savingFood'),
      };
    }

    case 'meal': {
      const mealEdit = kindEditHandler(onEdit, 'meal', onEditMealShare);

      return {
        actions: (
          <Button
            label={t('opticalTransfer.share.saveToMyMeals')}
            onPress={() => onSave({ envelope, localFoodIds })}
            size="sm"
            variant="accent"
            width="full"
          />
        ),
        preview: (
          <MealShareReview
            envelope={envelope}
            onEdit={mealEdit ?? ignoreEdit}
            readOnly={Boolean(result) || !mealEdit}
          />
        ),
        saved,
        savingMessage: t('opticalTransfer.share.saving'),
      };
    }

    case 'workout':
    case 'workoutPlan': {
      const workoutEdit = kindEditHandler(onEdit, 'workout', onEditShare);

      return {
        actions: (
          <Button
            label={t(
              envelope.kind === 'workout'
                ? 'opticalTransfer.workoutShare.saveWorkout'
                : 'opticalTransfer.workoutShare.savePlan'
            )}
            disabled={envelope.summary.workouts.every((workout) => workout.exerciseCount === 0)}
            onPress={() => onSave({ envelope, localExerciseIds })}
            size="sm"
            variant="accent"
            width="full"
          />
        ),
        preview: (
          <WorkoutShareReview
            envelope={envelope}
            onEdit={workoutEdit ?? ignoreEdit}
            readOnly={Boolean(result) || !workoutEdit}
          />
        ),
        saved,
        savingMessage: t('opticalTransfer.workoutShare.saving'),
      };
    }

    case 'nutritionDay': {
      const dayEdit = kindEditHandler(onEdit, 'nutritionDay', onEditDayShare);

      return {
        actions: (
          <>
            <Text className="text-sm text-text-secondary">
              {t('opticalTransfer.share.dayModeExplainer')}
            </Text>
            <Button
              label={t('opticalTransfer.share.dayAdd')}
              onPress={() => onSave({ dayMode: 'add', envelope, localFoodIds })}
              size="sm"
              variant="accent"
              width="full"
            />
            {onRequestReplaceDay ? (
              <Button
                label={t('opticalTransfer.share.dayReplace')}
                onPress={() => onRequestReplaceDay({ dayMode: 'replace', envelope, localFoodIds })}
                size="sm"
                variant="outline"
                width="full"
              />
            ) : null}
          </>
        ),
        preview: (
          <NutritionDayShareReview
            envelope={envelope}
            onEdit={dayEdit ?? ignoreEdit}
            readOnly={Boolean(result) || !dayEdit}
          />
        ),
        saved,
        savingMessage: t('opticalTransfer.share.savingDay'),
      };
    }
  }
}
