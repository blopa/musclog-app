import { Pencil, Trophy } from 'lucide-react-native';
import { TextButton } from 'platework/src/components/TextButton';
import { PlatedSectionHeading } from 'platework/src/skin/PlatedSectionHeading';
import { SkinBox, useSkinInk } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import { type PersonalRecord, WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import {
  type TemplateRecommendation,
  WorkoutProgressionService,
} from '@/database/services/WorkoutProgressionService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { useExerciseUserSettings } from '@/hooks/useExerciseUserSettings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { getWeightUnitI18nKey } from '@/utils/units';
import { joinRecordTypes, summarizeWeeklyRecords } from '@/utils/weeklyRecords';

import { WorkoutRecommendationList } from './WorkoutRecommendationList';

export function WorkoutSummaryProgression({ logId }: { logId: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const successInk = useSkinInk('success');
  const { locale, formatInteger } = useFormatAppNumber();
  const { unitsFor } = useExerciseUserSettings();
  const [error, setError] = useState(false);
  const [records, setRecords] = useState<PersonalRecord[]>([]);
  const [recommendations, setRecommendations] = useState<TemplateRecommendation[]>([]);
  const [edit, setEdit] = useState(false);
  const load = useCallback(async () => {
    const { workoutLog } = await WorkoutService.getWorkoutWithDetails(logId);
    const [prs, targets] = await Promise.all([
      WorkoutAnalytics.detectPersonalRecords(workoutLog),
      workoutLog.templateId
        ? WorkoutProgressionService.projectTemplate(workoutLog.templateId)
        : Promise.resolve([]),
    ]);
    setRecords(prs);
    setRecommendations(targets);
  }, [logId]);
  useEffect(() => {
    void Promise.resolve()
      .then(load)
      .catch(() => setError(true));
  }, [load]);
  const recordRows = summarizeWeeklyRecords(records);

  const renderHeading = (label: string) =>
    isPlated(theme.skin) ? (
      <PlatedSectionHeading label={label} />
    ) : (
      <Text className="text-xl font-bold text-text-primary">{label}</Text>
    );

  return (
    <View className="w-full gap-6">
      {error ? (
        <Text accessibilityRole="alert" className="text-status-error">
          {t('errors.somethingWentWrong')}
        </Text>
      ) : null}
      {recordRows.length ? (
        <View className="gap-3">
          {renderHeading(t('workoutSummary.personalRecords'))}
          {recordRows.map((record) => {
            const units = unitsFor(record.exerciseId);
            return (
              <SkinBox
                tone="success"
                key={record.exerciseId}
                className="flex-row items-center gap-3 rounded-card border border-accent-primary bg-tint-primary p-3"
              >
                <Trophy
                  size={theme.iconSize.lg}
                  color={successInk ?? theme.colors.accent.primary}
                />
                <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-x-3">
                  <View className="min-w-0 grow basis-[140px]">
                    <Text className="text-base font-semibold text-text-primary" numberOfLines={2}>
                      {record.exerciseName}
                    </Text>
                    <Text className="text-xs font-semibold text-accent-primary">
                      {joinRecordTypes(record.types, t)}
                    </Text>
                  </View>
                  <Text className="ml-auto shrink-0 text-sm font-semibold tabular-nums text-text-primary">
                    {`${formatDisplayWeightKg(locale, units, record.best.weight)} ${t(getWeightUnitI18nKey(units))} × ${formatInteger(record.best.reps)}`}
                  </Text>
                </View>
              </SkinBox>
            );
          })}
        </View>
      ) : null}
      {recommendations.length ? (
        <View className="gap-3">
          {renderHeading(t('trainingFlow.nextTime'))}
          <WorkoutRecommendationList recommendations={recommendations} />
        </View>
      ) : null}
      <TextButton
        icon={Pencil}
        align="center"
        label={t('trainingFlow.editPerformed')}
        onPress={() => setEdit(true)}
      />
      {edit ? (
        <PastWorkoutDetailModal
          visible
          workoutId={logId}
          allowDelete={false}
          onClose={() => {
            setEdit(false);
            void Promise.resolve()
              .then(load)
              .catch(() => setError(true));
          }}
        />
      ) : null}
    </View>
  );
}
