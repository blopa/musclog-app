import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { GenericCard } from 'platework/src/components/GenericCard';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import {
  getExerciseTypeTranslationKey,
  getMuscleGroupTranslationKey,
} from '@/utils/exerciseTranslation';

type SelectedExerciseCardProps = {
  exerciseName: string;
  exerciseCategory?: string;
  exerciseType?: string;
  onChange?: () => void;
};

export function SelectedExerciseCard({
  exerciseName,
  exerciseCategory,
  exerciseType,
  onChange,
}: SelectedExerciseCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const translatedCategory = exerciseCategory
    ? t(getMuscleGroupTranslationKey(exerciseCategory))
    : '';
  const translatedType = exerciseType ? t(getExerciseTypeTranslationKey(exerciseType)) : '';
  const detailsText = [translatedCategory, translatedType]
    .filter(Boolean)
    .reduce((first, second) => (first ? t('common.joinBullet', { first, second }) : second), '');

  return (
    <GenericCard variant="flat">
      <View className="flex-row items-center gap-4 p-4">
        <View
          className="h-12 w-12 shrink-0 items-center justify-center rounded-control"
          style={{ backgroundColor: theme.colors.tint.primary20 }}
        >
          <MaterialIcons
            name="fitness-center"
            size={theme.iconSize['2xl']}
            color={theme.colors.accent.primary}
          />
        </View>

        <View className="min-w-0 flex-1">
          <Text
            className="mb-0.5 font-bold"
            style={{
              fontSize: theme.typography.fontSize.xxs + 2,
              color: theme.colors.accent.primary,
            }}
          >
            Selected Exercise
          </Text>
          <Text
            className="font-bold leading-tight"
            numberOfLines={1}
            style={{
              fontSize: theme.typography.fontSize.lg,
              color: theme.colors.text.primary,
            }}
          >
            {exerciseName}
          </Text>
          {detailsText ? (
            <Text
              className="truncate"
              numberOfLines={1}
              style={{
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.text.secondary,
              }}
            >
              {detailsText}
            </Text>
          ) : null}
        </View>

        {onChange ? (
          <Pressable
            accessibilityRole="button"
            onPress={onChange}
            className="flex-col items-center justify-center gap-0.5"
          >
            <MaterialIcons
              name="swap-horiz"
              size={theme.iconSize.lg}
              color={theme.colors.accent.primary}
            />
            <Text
              className="font-bold"
              style={{
                fontSize: theme.typography.fontSize.xxs + 1,
                color: theme.colors.accent.primary,
              }}
            >
              {t('common.change')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </GenericCard>
  );
}
