import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import type { MealEstimateReview } from '@/components/camera/mealEstimateReview';
import { CenteredModal } from '@/components/modals/CenteredModal';
import { type LogCardioInitial, LogCardioModal } from '@/components/modals/LogCardioModal';
import { type LogMealData, LogMealModal } from '@/components/modals/LogMealModal';
import { type VoiceBodyFat, VoiceBodyFatSheet } from '@/components/modals/VoiceBodyFatSheet';
import {
  type VoiceMeasurement,
  VoiceMeasurementSheet,
} from '@/components/modals/VoiceMeasurementSheet';
import { type VoiceWeighIn, VoiceWeightSheet } from '@/components/modals/VoiceWeightSheet';
import { Button } from '@/components/theme/Button';
import { ListRow } from '@/components/theme/ListRow';
import type { MealType } from '@/database/models/NutritionLog';
import { useTheme } from '@/hooks/useTheme';
import type { MealEstimateProgressLine } from '@/utils/mealEstimateProgress';
import { VOICE_TOOLS } from '@/utils/voiceCommand/tools';
import type { VoiceActionTool } from '@/utils/voiceCommand/types';
import type { WorkoutChoice } from '@/utils/voiceCommand/workoutMatch';

export type VoiceCommandModalState =
  | { kind: 'working'; transcript: string }
  | { kind: 'pick'; transcript: string; offered: VoiceActionTool[] }
  | { kind: 'bodyFat'; transcript: string; bodyFat: VoiceBodyFat }
  | { kind: 'weight'; transcript: string; weighIn: VoiceWeighIn }
  | { kind: 'measurement'; transcript: string; measurement: VoiceMeasurement }
  | { kind: 'estimating'; transcript: string }
  | {
      kind: 'mealReview';
      transcript: string;
      review: MealEstimateReview;
      day: Date;
      mealType: MealType;
    }
  | { kind: 'workoutChoice'; transcript: string; workouts: WorkoutChoice[] }
  | { kind: 'cardio'; transcript: string; initial: LogCardioInitial };

const TITLE_KEYS: Record<VoiceCommandModalState['kind'], string> = {
  working: 'voiceInput.command.workingTitle',
  pick: 'voiceInput.command.pickTitle',
  bodyFat: 'voiceInput.command.bodyFat.title',
  weight: 'voiceInput.command.weight.title',
  measurement: 'voiceInput.command.measurement.title',
  estimating: 'voiceInput.command.mealTitle',
  mealReview: 'voiceInput.command.mealTitle',
  workoutChoice: 'voiceInput.command.workoutTitle',
  cardio: 'cardio.title',
};

type VoiceCommandModalProps = {
  state: VoiceCommandModalState | null;
  progress?: MealEstimateProgressLine | null;
  onCancel: () => void;
  onAskCoach: (transcript: string) => void;
  onPickTool: (transcript: string, tool: VoiceActionTool) => void;
  onWeighInClose: (saved: boolean) => void;
  onBodyFatClose: (saved: boolean) => void;
  onMeasurementClose: (saved: boolean) => void;
  onLogMeal: (data: LogMealData) => Promise<void>;
  onMealReviewClose: () => void;
  onPickWorkout: (workout: WorkoutChoice) => void;
  onCardioLogged: () => void;
  onCardioClose: () => void;
};

/**
 * Every stage of a voice command that needs the person's attention, in one modal: waiting for the
 * answer (cancellable), picking the tool they meant when no command could be run or the workout they
 * meant when several could be, and the sheets a command opens here (the weigh-in, the measurements, the meal review
 * and the walk or run). Those are its children, never siblings: iOS drops a second modal presented
 * beside the first.
 */
export function VoiceCommandModal({
  state,
  progress,
  onCancel,
  onAskCoach,
  onPickTool,
  onWeighInClose,
  onBodyFatClose,
  onMeasurementClose,
  onLogMeal,
  onMealReviewClose,
  onPickWorkout,
  onCardioLogged,
  onCardioClose,
}: VoiceCommandModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isPicking = state?.kind === 'pick';

  const cancelButton = (
    <Button
      label={t('common.cancel')}
      variant="outline"
      size="md"
      width="full"
      onPress={onCancel}
    />
  );

  const footer = isPicking ? (
    <View className="flex-row flex-wrap gap-3">
      <View className="grow basis-[140px]">{cancelButton}</View>
      <View className="grow basis-[140px]">
        <Button
          label={t('voiceInput.command.askCoach')}
          variant="outline"
          size="md"
          width="full"
          onPress={() => (state ? onAskCoach(state.transcript) : undefined)}
        />
      </View>
    </View>
  ) : (
    cancelButton
  );

  return (
    <CenteredModal
      visible={state !== null}
      onClose={onCancel}
      title={t(TITLE_KEYS[state?.kind ?? 'working'])}
      footer={footer}
      scrollable
    >
      <View className="gap-4">
        <Text selectable className="text-base text-text-primary">
          {state?.transcript}
        </Text>
        {state?.kind === 'working' || state?.kind === 'estimating' ? (
          <ActivityIndicator color={theme.colors.accent.primary} />
        ) : null}
        {state?.kind === 'estimating' && progress ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-center text-sm text-text-secondary"
          >
            {t(progress.key, progress.options)}
          </Text>
        ) : null}
        {state?.kind === 'pick' ? (
          <View className="gap-2">
            <Text className="text-sm text-text-secondary">{t('voiceInput.command.pickHint')}</Text>
            {state.offered
              .filter((name) => name !== 'ask_coach')
              .map((name) => (
                <ListRow
                  key={name}
                  variant="filled"
                  title={t(VOICE_TOOLS[name].titleKey)}
                  subtitle={t(VOICE_TOOLS[name].labelKey)}
                  onPress={() => onPickTool(state.transcript, name)}
                />
              ))}
          </View>
        ) : null}
        {state?.kind === 'workoutChoice' ? (
          <View className="gap-2">
            {state.workouts.map((workout) => (
              <ListRow
                key={`${workout.templateId}:${workout.planId ?? ''}`}
                variant="filled"
                title={workout.name}
                subtitle={workout.planName}
                onPress={() => onPickWorkout(workout)}
              />
            ))}
          </View>
        ) : null}
      </View>
      {state?.kind === 'bodyFat' ? (
        <VoiceBodyFatSheet bodyFat={state.bodyFat} onClose={onBodyFatClose} />
      ) : null}
      {state?.kind === 'weight' ? (
        <VoiceWeightSheet weighIn={state.weighIn} onClose={onWeighInClose} />
      ) : null}
      {state?.kind === 'measurement' ? (
        <VoiceMeasurementSheet measurement={state.measurement} onClose={onMeasurementClose} />
      ) : null}
      {state?.kind === 'mealReview' ? (
        <LogMealModal
          visible
          onClose={onMealReviewClose}
          meal={state.review.meal}
          ingredients={state.review.ingredients}
          initialDate={state.day}
          initialMealType={state.mealType}
          onLogMeal={onLogMeal}
        />
      ) : null}
      {state?.kind === 'cardio' ? (
        <LogCardioModal
          visible
          initial={state.initial}
          onLogged={onCardioLogged}
          onClose={onCardioClose}
        />
      ) : null}
    </CenteredModal>
  );
}
