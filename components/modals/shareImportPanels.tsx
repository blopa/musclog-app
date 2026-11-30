import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { OpticalFoodSharePreview } from '@/components/optical/OpticalFoodSharePreview';
import { OpticalMealSharePreview } from '@/components/optical/OpticalMealSharePreview';
import { OpticalNutritionDaySharePreview } from '@/components/optical/OpticalNutritionDaySharePreview';
import { Button } from '@/components/theme/Button';
import type { ShareImportRequest, ShareImportResult } from '@/database/share/importShareEnvelope';
import type { MusclogShareEnvelope } from '@/utils/share/shareEnvelope';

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
