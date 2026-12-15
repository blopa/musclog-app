import { CheckCircle, Flag, Plus } from 'lucide-react-native';
import { createElement, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, Text, View } from 'react-native';

import { CardStatRow } from '@/components/cards/CardStatRow';
import { GenericCard } from '@/components/cards/GenericCard';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { Sticker, StickerPhoto } from '@/components/skin/Sticker';
import { Button } from '@/components/theme/Button';
import type { Units } from '@/constants/settings';
import { UserMetricService } from '@/database/services/UserMetricService';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';
import { getExerciseIconConfig, isBodyweightExercise } from '@/utils/workout';
import { calculateExerciseVolume } from '@/utils/workoutCalculator';
import { isResolvedWorkoutSet, isWorkingSet } from '@/utils/workoutSetCompletion';

import { FullScreenModal } from './FullScreenModal';

const SUCCESS_ICON_SIZE = 112;
const INNER_ICON_OFFSET = 8;
const CARD_IMAGE_SIZE = 80;

type FreeSessionExerciseCompleteModalProps = {
  visible: boolean;
  onClose: () => void;
  exerciseName: string;
  sets: EnrichedWorkoutLogSet[];
  exerciseId: string;
  units: Units;
  exerciseImageUrl?: string | null;
  equipmentType?: string | null;
  onAddNextExercise: () => void;
  onFinishWorkout: () => void;
  isFinishing?: boolean;
};

export function FreeSessionExerciseCompleteModal({
  visible,
  onClose,
  exerciseName,
  sets,
  exerciseId,
  units,
  exerciseImageUrl,
  equipmentType,
  onAddNextExercise,
  onFinishWorkout,
  isFinishing = false,
}: FreeSessionExerciseCompleteModalProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const weightUnitKey = getWeightUnitI18nKey(units);

  const iconConfig = useMemo(
    () => getExerciseIconConfig(theme, isBodyweightExercise(equipmentType ?? undefined)),
    [theme, equipmentType]
  );
  const photo = exerciseImageUrl?.trim() ? { uri: exerciseImageUrl } : null;

  const [bodyWeightKg, setBodyWeightKg] = useState(0);
  useEffect(() => {
    void UserMetricService.getUserBodyWeightKgForVolume().then(setBodyWeightKg);
  }, []);

  const { setsCompleted, totalVolumeKg } = useMemo(() => {
    const exerciseSets = sets.filter((s) => s.exerciseId === exerciseId);
    const completed = exerciseSets.filter(isResolvedWorkoutSet).length;
    const performedSets = exerciseSets.filter(isWorkingSet);

    const volume = calculateExerciseVolume(
      performedSets.map((s) => ({
        weight: s.weight ?? 0,
        reps: s.reps ?? 0,
        repsInReserve: s.repsInReserve ?? 0,
      })),
      { equipmentType: equipmentType ?? undefined },
      bodyWeightKg
    );

    return { setsCompleted: completed, totalVolumeKg: volume };
  }, [sets, exerciseId, equipmentType, bodyWeightKg]);

  const displayVolume = kgToDisplay(totalVolumeKg, units);
  const displayVolumeStr =
    displayVolume % 1 === 0 ? formatInteger(displayVolume) : formatDecimal(displayVolume, 1);

  const emerald = theme.colors.accent.primary;
  const indigo = theme.colors.status.indigo;
  const emerald20 = theme.colors.accent.primary20;
  const borderDark = theme.colors.border.dark;
  const textMuted = theme.colors.text.tertiary;

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('freeTraining.workoutName')}
      scrollable={false}
      closable={false}
    >
      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: theme.spacing.padding.lg }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center justify-between pb-4 pt-2">
          <View className="flex-1 items-center justify-center px-2">
            <Text className="text-[14px] font-bold" style={{ color: emerald }}>
              {t('freeTraining.inProgress')}
            </Text>
          </View>
          <View style={{ width: 40, height: 40 }} />
        </View>

        <View className="grow items-center justify-center">
          {isPlated(theme.skin) ? (
            <View className="mb-8 items-center">
              <Sticker size={SUCCESS_ICON_SIZE} tilt={-6}>
                {(ink) => <CheckCircle size={56} color={ink} strokeWidth={2.5} />}
              </Sticker>
            </View>
          ) : (
            <View className="mb-8 items-center justify-center">
              <View
                className="absolute rounded-full"
                style={{
                  width: SUCCESS_ICON_SIZE,
                  height: SUCCESS_ICON_SIZE,
                  borderWidth: 3,
                  borderTopColor: emerald,
                  borderRightColor: indigo,
                  borderBottomColor: emerald20,
                  borderLeftColor: emerald20,
                  transform: [{ rotate: '45deg' }],
                }}
              />
              <View
                style={{
                  width: SUCCESS_ICON_SIZE - INNER_ICON_OFFSET * 2,
                  height: SUCCESS_ICON_SIZE - INNER_ICON_OFFSET * 2,
                  borderRadius: theme.borderRadius.full,
                  overflow: 'hidden',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: theme.colors.accent.primary,
                }}
              >
                <CheckCircle size={48} color={theme.colors.text.onAccent} strokeWidth={2.5} />
              </View>
            </View>
          )}

          <View className="mb-10 items-center gap-2">
            <Text
              className="px-1 text-center font-bold text-text-primary"
              style={[{ fontSize: theme.typography.fontSize['3xl'] }, displayFont]}
            >
              {t('freeTraining.exerciseComplete.title')}
            </Text>
            <Text
              className="text-center"
              style={{ color: textMuted, fontSize: theme.typography.fontSize.base }}
            >
              {t('freeTraining.exerciseComplete.subtitle')}
            </Text>
          </View>

          {isPlated(theme.skin) ? (
            <View className="mb-8">
              <PlatedBandCard
                tone="cyan"
                title={exerciseName}
                leading={
                  <Sticker size={theme.size[photo ? '14' : '10']} tone="paper" tilt={-4}>
                    {(ink) =>
                      photo ? (
                        <StickerPhoto source={photo} />
                      ) : (
                        createElement(iconConfig.icon, { size: theme.iconSize.lg, color: ink })
                      )
                    }
                  </Sticker>
                }
              >
                <CardStatRow
                  stats={[
                    {
                      label: t('freeTraining.exerciseComplete.totalVolume'),
                      value: `${displayVolumeStr} ${t(weightUnitKey)}`,
                    },
                  ]}
                />
                <Text className="p-3 text-center text-sm font-semibold text-text-secondary">
                  {t('freeTraining.exerciseComplete.setsCompleted', { count: setsCompleted })}
                </Text>
              </PlatedBandCard>
            </View>
          ) : (
            <GenericCard
              variant="flat"
              containerStyle={{ marginBottom: theme.spacing.margin['2xl'] }}
            >
              <View
                className="flex-row items-start gap-4"
                style={{ padding: theme.spacing.padding.lg }}
              >
                <View
                  className="shrink-0 items-center justify-center overflow-hidden rounded-control border"
                  style={{
                    width: CARD_IMAGE_SIZE,
                    height: CARD_IMAGE_SIZE,
                    backgroundColor: photo ? undefined : iconConfig.iconBgColor,
                    borderColor: borderDark,
                  }}
                >
                  {photo ? (
                    <Image
                      source={photo}
                      style={{ width: CARD_IMAGE_SIZE, height: CARD_IMAGE_SIZE }}
                      resizeMode="cover"
                    />
                  ) : (
                    createElement(iconConfig.icon, {
                      size: theme.iconSize['2xl'],
                      color: iconConfig.iconColor,
                    })
                  )}
                </View>
                <View className="min-w-0 flex-1">
                  <Text
                    className="truncate font-bold text-text-primary"
                    numberOfLines={1}
                    style={{ fontSize: theme.typography.fontSize.xl }}
                  >
                    {exerciseName}
                  </Text>
                  <View className="mb-3 mt-1 flex-row items-center">
                    <CheckCircle
                      size={theme.iconSize.sm}
                      color={emerald}
                      style={{ marginRight: theme.spacing.margin['1half'] }}
                    />
                    <Text
                      style={{
                        color: textMuted,
                        fontSize: theme.typography.fontSize.sm,
                      }}
                    >
                      {t('freeTraining.exerciseComplete.setsCompleted', { count: setsCompleted })}
                    </Text>
                  </View>
                  <View className="mt-1 border-t pt-3" style={{ borderColor: borderDark }}>
                    <Text
                      className="mb-1 text-xs font-semibold"
                      style={{ color: textMuted, fontSize: theme.typography.fontSize.xs }}
                    >
                      {t('freeTraining.exerciseComplete.totalVolume')}
                    </Text>
                    <Text
                      className="font-bold text-text-primary"
                      style={{ fontSize: theme.typography.fontSize['2xl'] }}
                    >
                      {displayVolumeStr}{' '}
                      <Text
                        style={{
                          fontSize: theme.typography.fontSize.sm,
                          fontWeight: '500',
                          color: textMuted,
                        }}
                      >
                        {t(weightUnitKey)}
                      </Text>
                    </Text>
                  </View>
                </View>
              </View>
            </GenericCard>
          )}

          <View className="w-full gap-3">
            <Button
              label={t('freeTraining.exerciseComplete.addNextExercise')}
              icon={Plus}
              size="md"
              width="full"
              variant="gradientCta"
              onPress={() => {
                onAddNextExercise();
              }}
              disabled={isFinishing}
              style={{ minHeight: 56 }}
            />
            <Button
              label={t('freeTraining.exerciseComplete.finishWorkout')}
              icon={<Flag size={theme.iconSize.lg} color={textMuted} />}
              size="md"
              width="full"
              variant="outline"
              onPress={() => {
                onFinishWorkout();
              }}
              loading={isFinishing}
              disabled={isFinishing}
              style={{
                minHeight: 56,
                backgroundColor: 'transparent',
                borderColor: borderDark,
              }}
            />
          </View>
        </View>
      </ScrollView>
    </FullScreenModal>
  );
}
