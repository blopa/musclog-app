import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { MealEstimateReview } from '@/components/camera/mealEstimateReview';
import { CenteredModal } from '@/components/modals/CenteredModal';
import { type LogCardioInitial, LogCardioModal } from '@/components/modals/LogCardioModal';
import { type LogMealData, LogMealModal } from '@/components/modals/LogMealModal';
import { VoiceBodyFatSheet } from '@/components/modals/VoiceBodyFatSheet';
import { CONFIRM_TITLE_KEYS } from '@/components/modals/voiceConfirmTitles';
import { VoiceMeasurementSheet } from '@/components/modals/VoiceMeasurementSheet';
import { VoiceWeightSheet } from '@/components/modals/VoiceWeightSheet';
import { Button } from '@/components/theme/Button';
import { ListRow } from '@/components/theme/ListRow';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import type { MealType } from '@/database/models/NutritionLog';
import { useTheme } from '@/hooks/useTheme';
import type { MealEstimateProgressLine } from '@/utils/mealEstimateProgress';
import { VOICE_TOOLS } from '@/utils/voiceCommand/tools';
import type { VoiceActionTool, VoiceConfirmAction } from '@/utils/voiceCommand/types';
import type { WorkoutChoice } from '@/utils/voiceCommand/workoutMatch';

export type VoiceCommandModalState =
  | { kind: 'working'; transcript: string }
  | { kind: 'pick'; transcript: string; offered: VoiceActionTool[] }
  | { kind: 'confirm'; transcript: string; action: VoiceConfirmAction }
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

const TITLE_KEYS: Record<Exclude<VoiceCommandModalState['kind'], 'confirm'>, string> = {
  working: 'voiceInput.command.workingTitle',
  pick: 'voiceInput.command.pickTitle',
  estimating: 'voiceInput.command.mealTitle',
  mealReview: 'voiceInput.command.mealTitle',
  workoutChoice: 'voiceInput.command.workoutTitle',
  cardio: 'cardio.title',
};

function titleKeyOf(state: VoiceCommandModalState | null): string {
  if (state === null) {
    return TITLE_KEYS.working;
  }

  return state.kind === 'confirm' ? CONFIRM_TITLE_KEYS[state.action.kind] : TITLE_KEYS[state.kind];
}

function ConfirmSheet({
  action,
  onClose,
}: {
  action: VoiceConfirmAction;
  onClose: (saved: boolean) => void;
}) {
  switch (action.kind) {
    case 'logWeight':
      return <VoiceWeightSheet weighIn={action} onClose={onClose} />;
    case 'logBodyFat':
      return <VoiceBodyFatSheet bodyFat={action} onClose={onClose} />;
    case 'logMeasurement':
      return <VoiceMeasurementSheet measurement={action} onClose={onClose} />;
  }
}

type VoiceCommandModalProps = {
  state: VoiceCommandModalState | null;
  progress?: MealEstimateProgressLine | null;
  onCancel: () => void;
  onAskCoach: (transcript: string) => void;
  onPickTool: (transcript: string, tool: VoiceActionTool) => void;
  onLogMeal: (data: LogMealData) => Promise<void>;
  onPickWorkout: (workout: WorkoutChoice) => void;
  onSaved: () => void;
  onFlowClose: () => void;
};

// The sheets are children, never siblings: iOS drops a second modal presented beside the first.
export function VoiceCommandModal({
  state,
  progress,
  onCancel,
  onAskCoach,
  onPickTool,
  onLogMeal,
  onPickWorkout,
  onSaved,
  onFlowClose,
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
      title={t(titleKeyOf(state))}
      footer={footer}
      scrollable
    >
      <View className="gap-4">
        <Text selectable className="text-base text-text-primary">
          {state?.transcript}
        </Text>
        {state?.kind === 'working' || state?.kind === 'estimating' ? (
          <ThemedActivityIndicator color={theme.colors.accent.primary} />
        ) : null}
        {state?.kind === 'estimating' && progress ? (
          <Text
            accessibilityLiveRegion="polite"
            className="text-center text-sm text-text-secondary"
          >
            {t(progress.key, progress.options ?? {})}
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
      {state?.kind === 'confirm' ? (
        <ConfirmSheet
          action={state.action}
          onClose={(saved) => {
            if (saved) {
              onSaved();
            }

            onFlowClose();
          }}
        />
      ) : null}
      {state?.kind === 'mealReview' ? (
        <LogMealModal
          visible
          onClose={onFlowClose}
          meal={state.review.meal}
          ingredients={state.review.ingredients}
          initialDate={state.day}
          initialMealType={state.mealType}
          onLogMeal={onLogMeal}
        />
      ) : null}
      {state?.kind === 'cardio' ? (
        <LogCardioModal visible initial={state.initial} onLogged={onSaved} onClose={onFlowClose} />
      ) : null}
    </CenteredModal>
  );
}
