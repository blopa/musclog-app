import { Button } from 'platework/src/components/Button';
import { NumericTextField } from 'platework/src/components/NumericTextField';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import type { Units } from '@/constants/settings';
import type { SessionSetValues } from '@/database/services/WorkoutSessionService';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { handleError } from '@/utils/handleError';
import { getWeightUnitI18nKey } from '@/utils/units';

import { RirQuickPick } from './RirQuickPick';
import {
  effortDraftProblems,
  linkEffortPatch,
  type SetDraftField,
  setDraftProblem,
  valuesFromDraft,
} from './setDraft';

const INVALID_FIELD_KEYS = {
  weight: 'trainingFlow.invalidWeight',
  reps: 'trainingFlow.invalidReps',
  rir: 'trainingFlow.invalidRir',
  rpe: 'trainingFlow.invalidRpe',
  partials: 'trainingFlow.invalidPartials',
} as const satisfies Record<SetDraftField, string>;

export type VoiceLogSetSheetProps = {
  visible: boolean;
  exerciseName: string;
  setLabel: string;
  units: Units;
  initialDraft: SessionDraft;
  locale: string;
  busy: boolean;
  manual: boolean;
  onSave: (values: SessionSetValues) => Promise<boolean>;
  onClose: () => void;
};

function VoiceLogSetSheetBody({
  visible,
  exerciseName,
  setLabel,
  units,
  initialDraft,
  locale,
  busy,
  manual,
  onSave,
  onClose,
}: VoiceLogSetSheetProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<SessionDraft>(initialDraft);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const invalidField = setDraftProblem(draft, locale);
  const effortProblems = effortDraftProblems(draft, locale);
  const unitLabel = t(getWeightUnitI18nKey(units));
  const editable = !busy && !saving;

  const updateDraft = (patch: Partial<SessionDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };

  const handleSave = async () => {
    if (busy || savingRef.current || invalidField !== null) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const retyped = draft.weight !== initialDraft.weight || draft.reps !== initialDraft.reps;
      const saved = await onSave(valuesFromDraft(draft, units, locale, manual || retyped));
      if (saved) {
        onClose();
      }
    } catch (error) {
      handleError(error, 'VoiceLogSetSheet.save');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('voiceInput.workout.logSet.title')}
      subtitle={t('voiceInput.workout.logSet.setSubtitle', {
        exercise: exerciseName,
        set: setLabel,
      })}
      footer={
        <Button
          label={t('voiceInput.workout.logSet.save')}
          variant="accent"
          size="md"
          width="full"
          loading={saving}
          disabled={busy || saving || invalidField !== null}
          testID="voice-log-set-save"
          onPress={() => void handleSave()}
        />
      }
    >
      <View className="gap-4 pb-2" testID="voice-log-set-sheet">
        <View className="flex-row gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <View className="flex-row items-center gap-1">
              <Text className="text-xs font-semibold text-text-secondary">
                {t('workoutSession.weight')}
              </Text>
              <Text className="text-xs font-medium text-text-tertiary">{unitLabel}</Text>
            </View>
            <NumericTextField
              accessibilityLabel={t('workoutSession.weight')}
              testID="voice-log-set-weight"
              value={draft.weight}
              editable={editable}
              onChangeText={(weight) => updateDraft({ weight })}
              invalid={invalidField === 'weight'}
            />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            <Text className="text-xs font-semibold text-text-secondary">
              {t('workoutSession.reps')}
            </Text>
            <NumericTextField
              accessibilityLabel={t('workoutSession.reps')}
              testID="voice-log-set-reps"
              value={draft.reps}
              editable={editable}
              onChangeText={(reps) => updateDraft({ reps })}
              integer
              invalid={invalidField === 'reps'}
            />
          </View>
        </View>

        <View className="gap-1">
          <Text className="text-xs font-semibold text-text-secondary">
            {t('trainingFlow.rirLabel')}
          </Text>
          <NumericTextField
            accessibilityLabel={t('trainingFlow.rirLabel')}
            testID="voice-log-set-rir"
            value={draft.rir ?? ''}
            editable={editable}
            onChangeText={(rir) => updateDraft(linkEffortPatch({ rir }, locale))}
            invalid={effortProblems.includes('rir')}
            placeholder="–"
          />
          <Text className="text-xs text-text-tertiary">{t('trainingFlow.rirHint')}</Text>
        </View>

        <RirQuickPick
          value={draft.rir}
          disabled={!editable}
          onChange={(rir) => updateDraft(linkEffortPatch({ rir }, locale))}
          testID="voice-log-set-rir-quick"
        />

        {invalidField !== null ? (
          <Text className="text-sm text-status-error" accessibilityRole="alert">
            {t(INVALID_FIELD_KEYS[invalidField])}
          </Text>
        ) : null}
      </View>
    </BottomPopUp>
  );
}

/**
 * Confirmation sheet for logging a workout set spoken by voice. Prefills the next unresolved set's
 * values with any spoken fields overlaid and waits for an explicit tap to save.
 */
export function VoiceLogSetSheet(props: VoiceLogSetSheetProps) {
  if (!props.visible) {
    return null;
  }

  return <VoiceLogSetSheetBody {...props} />;
}
