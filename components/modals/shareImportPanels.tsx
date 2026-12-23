import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { FoodShareReview } from '@/components/optical/FoodShareReview';
import { MealShareReview } from '@/components/optical/MealShareReview';
import { NutritionDayShareReview } from '@/components/optical/NutritionDayShareReview';
import { ShareSavedView } from '@/components/optical/ShareSavedView';
import { WorkoutShareReview } from '@/components/planReview/WorkoutShareReview';
import { Button } from '@/components/theme/Button';
import type { ShareImportRequest, ShareImportResult } from '@/database/share/importShareEnvelope';
import type {
  DayShareEditHandler,
  FoodShareEditHandler,
  MealShareEditHandler,
  ShareEdit,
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
  onEditMealShare?: MealShareEditHandler;
  onEditFoodShare?: FoodShareEditHandler;
  onEditDayShare?: DayShareEditHandler;
  onEditShare: ShareEdit;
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

export function resolveShareImportPanel(context: ShareImportPanelContext): ShareImportPanelContent {
  const { envelope, formatInteger, onRequestReplaceDay, onSave, result, t } = context;
  const { localExerciseIds, localFoodIds, onEditMealShare, onEditShare } = context;
  const { onEditFoodShare, onEditDayShare } = context;
  const saved = result ? (
    <ShareSavedView
      envelope={envelope}
      sentence={shareSavedSentence({ envelope, formatInteger, result, t })}
    />
  ) : undefined;

  switch (envelope.kind) {
    case 'food': {
      const usingOwnFood = localFoodIds?.includes(String(envelope.rootId)) ?? false;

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
            onEdit={onEditFoodShare ?? ignoreEdit}
            usingOwnFood={usingOwnFood}
            readOnly={Boolean(result) || !onEditFoodShare}
          />
        ),
        saved,
        savingMessage: t('opticalTransfer.share.savingFood'),
      };
    }

    case 'meal':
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
            onEdit={onEditMealShare ?? ignoreEdit}
            readOnly={Boolean(result) || !onEditMealShare}
          />
        ),
        saved,
        savingMessage: t('opticalTransfer.share.saving'),
      };

    case 'workout':
    case 'workoutPlan':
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
          <WorkoutShareReview envelope={envelope} onEdit={onEditShare} readOnly={Boolean(result)} />
        ),
        saved,
        savingMessage: t('opticalTransfer.workoutShare.saving'),
      };

    case 'nutritionDay':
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
            onEdit={onEditDayShare ?? ignoreEdit}
            readOnly={Boolean(result) || !onEditDayShare}
          />
        ),
        saved,
        savingMessage: t('opticalTransfer.share.savingDay'),
      };
  }
}
