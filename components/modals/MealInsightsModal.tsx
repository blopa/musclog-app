import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { Button } from '@/components/theme/Button';
import type { MealType } from '@/database/models/NutritionLog';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

import { CenteredModal } from './CenteredModal';

type MealInsightsModalProps = {
  visible: boolean;
  onClose: () => void;
  mealType?: MealType;
  day?: string;
  isLoading: boolean;
  onSubmit: (userRemarks: string) => void;
};

export function MealInsightsModal({
  visible,
  onClose,
  mealType,
  day,
  isLoading,
  onSubmit,
}: MealInsightsModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [remarks, setRemarks] = useState('');

  const placeholder = t(
    mealType
      ? 'food.mealInsights.contextInputPlaceholder'
      : 'food.dayInsights.contextInputPlaceholder'
  );

  const handleSubmit = () => {
    onSubmit(remarks);
  };

  return (
    <CenteredModal
      visible={visible}
      onClose={onClose}
      isLoading={isLoading}
      title={t(mealType ? 'food.mealInsights.title' : 'food.dayInsights.title')}
      subtitle={
        mealType
          ? t('food.mealInsights.subtitle', {
              meal: t(`food.meals.${mealType === 'snack' ? 'snacks' : mealType}`),
            })
          : t('food.dayInsights.subtitle', { date: day })
      }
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
            {t(mealType ? 'food.mealInsights.loadingText' : 'food.dayInsights.loadingText')}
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
