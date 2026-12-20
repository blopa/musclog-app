import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { OpticalFoodSharePreview } from '@/components/optical/OpticalFoodSharePreview';
import { OpticalMealSharePreview } from '@/components/optical/OpticalMealSharePreview';
import { OpticalNutritionDaySharePreview } from '@/components/optical/OpticalNutritionDaySharePreview';
import { Button } from '@/components/theme/Button';
import type { ShareImportRequest, ShareImportResult } from '@/database/share/importShareEnvelope';
import type { MusclogShareEnvelope, WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';

import { type ShareSavedSentence, shareSavedSentence } from './shareSavedSentence';

export interface ShareImportPanelContext {
  envelope: MusclogShareEnvelope;
  formatInteger: (value: number) => string;
  onRequestReplaceDay: (request: ShareImportRequest) => void;
  onSave: (request: ShareImportRequest) => void;
  result?: ShareImportResult;
  t: TFunction;
}

export interface ShareImportPanelContent {
  actions: ReactNode;
  preview: ReactNode;
  saved?: ShareSavedSentence;
  savingMessage: string;
}

export interface WorkoutSharePanelContext {
  envelope: WorkoutShareEnvelope;
  formatInteger: (value: number) => string;
  onSave: (request: ShareImportRequest) => void;
  result?: ShareImportResult;
  t: TFunction;
}

export function resolveWorkoutSharePanel({
  envelope,
  formatInteger,
  onSave,
  result,
  t,
}: WorkoutSharePanelContext): ShareImportPanelContent {
  const saved = result ? shareSavedSentence({ envelope, formatInteger, result, t }) : undefined;

  return {
    actions: (
      <Button
        label={t(
          envelope.kind === 'workout'
            ? 'opticalTransfer.workoutShare.saveWorkout'
            : 'opticalTransfer.workoutShare.savePlan'
        )}
        onPress={() => onSave({ envelope })}
        size="sm"
        variant="accent"
        width="full"
      />
    ),
    preview: (
      <View className="gap-4">
        <View className="gap-1">
          <Text className="text-xl font-bold text-text-primary">{envelope.summary.name}</Text>
          {envelope.summary.description ? (
            <Text className="text-sm text-text-secondary">{envelope.summary.description}</Text>
          ) : null}
        </View>
        <Text className="text-sm text-text-secondary">
          {t('opticalTransfer.workoutShare.workouts', {
            count: envelope.summary.workouts.length,
          })}
        </Text>
        {envelope.summary.workouts.map((workout, index) => (
          <View className="gap-1" key={`${workout.name}-${index}`}>
            <Text className="text-sm font-semibold text-text-primary">{workout.name}</Text>
            <Text className="text-sm text-text-secondary">
              {t('opticalTransfer.workoutShare.exercises', { count: workout.exerciseCount })}
            </Text>
          </View>
        ))}
      </View>
    ),
    saved,
    savingMessage: t('opticalTransfer.workoutShare.saving'),
  };
}

export function resolveShareImportPanel(context: ShareImportPanelContext): ShareImportPanelContent {
  const { envelope, formatInteger, onRequestReplaceDay, onSave, result, t } = context;
  const saved = result ? shareSavedSentence({ envelope, formatInteger, result, t }) : undefined;

  switch (envelope.kind) {
    case 'food':
      return {
        actions: (
          <Button
            label={t('opticalTransfer.share.saveToMyFoods')}
            onPress={() => onSave({ envelope })}
            size="sm"
            variant="accent"
            width="full"
          />
        ),
        preview: <OpticalFoodSharePreview summary={envelope.summary} />,
        saved,
        savingMessage: t('opticalTransfer.share.savingFood'),
      };

    case 'meal':
      return {
        actions: (
          <Button
            label={t('opticalTransfer.share.saveToMyMeals')}
            onPress={() => onSave({ envelope })}
            size="sm"
            variant="accent"
            width="full"
          />
        ),
        preview: <OpticalMealSharePreview summary={envelope.summary} />,
        saved,
        savingMessage: t('opticalTransfer.share.saving'),
      };

    case 'workout':
    case 'workoutPlan':
      return resolveWorkoutSharePanel({ envelope, formatInteger, onSave, result, t });

    case 'nutritionDay':
      return {
        actions: (
          <>
            <Text className="text-sm text-text-secondary">
              {t('opticalTransfer.share.dayModeExplainer')}
            </Text>
            <Button
              label={t('opticalTransfer.share.dayAdd')}
              onPress={() => onSave({ dayMode: 'add', envelope })}
              size="sm"
              variant="accent"
              width="full"
            />
            <Button
              label={t('opticalTransfer.share.dayReplace')}
              onPress={() => onRequestReplaceDay({ dayMode: 'replace', envelope })}
              size="sm"
              variant="outline"
              width="full"
            />
          </>
        ),
        preview: <OpticalNutritionDaySharePreview summary={envelope.summary} />,
        saved,
        savingMessage: t('opticalTransfer.share.savingDay'),
      };
  }
}
