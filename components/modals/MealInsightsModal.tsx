import { Button } from 'platework/src/components/Button';
import { FieldSurface } from 'platework/src/skin/FieldSurface';
import { isPlated } from 'platework/src/theme/skin';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';

import type { MealType } from '@/database/models/NutritionLog';
import { useTheme } from '@/hooks/useTheme';
import { mealLabelKey } from '@/utils/mealTypes';

import { CenteredModal } from './CenteredModal';

const INSIGHTS_COPY = {
  meal: {
    titleKey: 'food.mealInsights.title',
    subtitleKey: 'food.mealInsights.subtitle',
    labelKey: 'food.mealInsights.contextInputPlaceholder',
    messageKey: 'food.mealInsights.loadingText',
  },
  day: {
    titleKey: 'food.dayInsights.title',
    subtitleKey: 'food.dayInsights.subtitle',
    labelKey: 'food.dayInsights.contextInputPlaceholder',
    messageKey: 'food.dayInsights.loadingText',
  },
} as const;

type MealInsightsModalProps = {
  visible: boolean;
  onClose: () => void;
  subject: { kind: 'meal'; mealType: MealType } | { kind: 'day'; date: string };
  isLoading: boolean;
  onSubmit: (userRemarks: string) => void;
};

export function MealInsightsModal({
  visible,
  onClose,
  subject,
  isLoading,
  onSubmit,
}: MealInsightsModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [remarks, setRemarks] = useState('');

  const copy = INSIGHTS_COPY[subject.kind];
  const placeholder = t(copy.labelKey);
  const subtitleValues =
    subject.kind === 'meal' ? { meal: t(mealLabelKey(subject.mealType)) } : { date: subject.date };

  const handleSubmit = () => {
    onSubmit(remarks);
  };

  return (
    <CenteredModal
      visible={visible}
      onClose={onClose}
      isLoading={isLoading}
      title={t(copy.titleKey)}
      subtitle={t(copy.subtitleKey, subtitleValues)}
    >
      {isLoading ? (
        <View className="items-center gap-4 py-4">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
          <Text
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            {t(copy.messageKey)}
          </Text>
        </View>
      ) : (
        <View className="gap-4">
          <View className="gap-1">
            <Text
              style={{
                color: theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.xs,
                fontWeight: '500',
              }}
            >
              {t('food.mealInsights.contextInputLabel')}
            </Text>
            {isPlated(theme.skin) ? (
              <FieldSurface faceStyle={{ padding: theme.spacing.padding.md, minHeight: 80 }}>
                <TextInput
                  accessibilityLabel={t('food.mealInsights.contextInputLabel')}
                  value={remarks}
                  onChangeText={setRemarks}
                  placeholder={placeholder}
                  placeholderTextColor={theme.colors.text.tertiary}
                  multiline
                  numberOfLines={3}
                  style={{
                    color: theme.colors.text.primary,
                    fontSize: theme.typography.fontSize.sm,
                    textAlignVertical: 'top',
                  }}
                />
              </FieldSurface>
            ) : (
              <TextInput
                accessibilityLabel={t('food.mealInsights.contextInputLabel')}
                value={remarks}
                onChangeText={setRemarks}
                placeholder={placeholder}
                placeholderTextColor={theme.colors.text.tertiary}
                multiline
                numberOfLines={3}
                style={{
                  backgroundColor: theme.colors.background.tint,
                  borderColor: theme.colors.border.dark,
                  borderWidth: theme.borderWidth.thin,
                  borderRadius: theme.borderRadius.md,
                  color: theme.colors.text.primary,
                  fontSize: theme.typography.fontSize.sm,
                  padding: theme.spacing.padding.md,
                  minHeight: 80,
                  textAlignVertical: 'top',
                }}
              />
            )}
          </View>
          <Button
            label={t('food.mealInsights.submitButton')}
            variant="accent"
            size="md"
            width="full"
            onPress={handleSubmit}
          />
        </View>
      )}
    </CenteredModal>
  );
}
