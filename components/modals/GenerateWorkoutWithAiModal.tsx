import { Dumbbell, Sparkles } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { SkinBox } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { FieldError } from '@/components/theme/FieldError';
import { TextInput } from '@/components/theme/TextInput';
import { useSnackbar } from '@/context/SnackbarContext';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import AiService from '@/services/AiService';
import { type ChatHistoryEntry } from '@/utils/coachAI';
import { generateWorkoutPlan } from '@/utils/coachFeatures';
import { handleError } from '@/utils/handleError';
import { trainingRules } from '@/utils/rules/training';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import { type PreparedWorkoutPlan, prepareWorkoutPlan, saveWorkoutPlan } from '@/utils/workoutAI';

import { FullScreenModal } from './FullScreenModal';

const { minDescriptionLength } = trainingRules.planGeneration;

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function GenerateWorkoutWithAiModal({ visible, onClose }: Props) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const theme = useTheme();
  const [preferences, setPreferences] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useSubModalState<string | null>(visible, null);
  const [draft, setDraft] = useState<PreparedWorkoutPlan | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const { units } = useSettings();
  const { formatInteger } = useFormatAppNumber();

  const request = preferences.trim();
  const isRequestTooShort = request.length < minDescriptionLength;

  useKeepScreenAwake('generate-workout-ai', isGenerating);

  const handleGenerate = useCallback(async () => {
    setGenerateError(null);
    const aiConfig = await AiService.getAiConfig();
    if (!aiConfig) {
      showSnackbar('error', t('workouts.aiGeneration.aiNotConfigured'));
      return;
    }

    setIsGenerating(true);
    const errorMessage = t('workouts.aiGeneration.errorMessage');
    try {
      const history: ChatHistoryEntry[] = [{ role: 'user', content: request }];

      const result = await generateWorkoutPlan(aiConfig, history, 'exercise');
      if (!result) {
        setGenerateError(errorMessage);
        return;
      }

      const prepared = await prepareWorkoutPlan(result);
      if (prepared.templates.length === 0) {
        setGenerateError(errorMessage);
        return;
      }

      setDraft(prepared);
    } catch {
      setGenerateError(errorMessage);
    } finally {
      setIsGenerating(false);
    }
  }, [request, showSnackbar, t]);

  const handleClose = useCallback(() => {
    setDraft(null);
    onClose();
  }, [onClose]);

  const handleSave = useCallback(async () => {
    if (!draft) {
      return;
    }

    setIsSaving(true);
    try {
      await saveWorkoutPlan(draft);
      setPreferences('');
      handleClose();
    } catch (error) {
      handleError(error, 'GenerateWorkoutWithAiModal.save', {
        snackbarMessage: t('workouts.aiGeneration.errorMessage'),
      });
    } finally {
      setIsSaving(false);
    }
  }, [draft, handleClose, t]);

  const footer = draft ? (
    <View className="gap-2">
      <Button
        label={t('workouts.aiGeneration.saveButton')}
        variant="gradientCta"
        size="md"
        width="full"
        onPress={handleSave}
        loading={isSaving}
        disabled={isSaving}
      />
      <Button
        label={t('workouts.aiGeneration.discardButton')}
        variant="outline"
        size="md"
        width="full"
        onPress={() => setDraft(null)}
        disabled={isSaving}
      />
    </View>
  ) : (
    <View className="gap-2">
      <FieldError message={generateError} />
      {isRequestTooShort ? (
        <Text className="text-center text-sm text-text-secondary">
          {t('workouts.aiGeneration.requirement', { count: minDescriptionLength })}
        </Text>
      ) : null}
      <Button
        label={t('workouts.aiGeneration.generateButton')}
        variant="gradientCta"
        size="md"
        width="full"
        icon={Dumbbell}
        onPress={handleGenerate}
        loading={isGenerating}
        disabled={isGenerating || isRequestTooShort}
      />
    </View>
  );

  const renderForm = () => (
    <>
      <View className="items-center px-4 pb-6 pt-8">
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.accent.primary10,
          }}
        >
          <Sparkles size={theme.iconSize['4xl']} color={theme.colors.accent.primary} />
        </View>
      </View>
      <View className="px-4 pb-6">
        <TextInput
          label={t('workouts.aiGeneration.preferencesLabel')}
          value={preferences}
          onChangeText={(text) => {
            setPreferences(text);
            setGenerateError(null);
          }}
          placeholder={t('workouts.aiGeneration.preferencesPlaceholder')}
          multiline
          numberOfLines={8}
        />
        <AiOutputNotice kind="plan" />
      </View>
    </>
  );

  const renderDraft = (plan: PreparedWorkoutPlan) => (
    <View className="gap-4 px-4 pb-6 pt-4">
      <Text
        className="font-bold"
        style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.lg }}
      >
        {plan.planName}
      </Text>
      <Text style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}>
        {t('workouts.aiGeneration.reviewIntro')}
      </Text>
      <AiOutputNotice kind="plan" />
      {plan.templates.map(({ template }, templateIndex) => (
        <SkinBox
          key={`${template.name}-${templateIndex}`}
          className="gap-2 rounded-card p-4"
          style={{ backgroundColor: theme.colors.background.card }}
        >
          <Text
            className="font-semibold"
            style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.base }}
          >
            {template.name}
          </Text>
          {template.exercises.map((exercise, exerciseIndex) => (
            <View key={`${exercise.id}-${exerciseIndex}`} className="flex-row gap-3">
              <Text
                className="min-w-0 flex-1"
                style={{
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.sm,
                }}
              >
                {exercise.label}
              </Text>
              <Text
                className="shrink-0"
                style={{
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.sm,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {exercise.weight
                  ? t('common.joinDot', {
                      first: `${formatInteger(exercise.sets)} × ${formatInteger(exercise.reps)}`,
                      second: `${formatInteger(Math.round(kgToDisplay(exercise.weight, units)))} ${getWeightUnit(units)}`,
                    })
                  : `${formatInteger(exercise.sets)} × ${formatInteger(exercise.reps)}`}
              </Text>
            </View>
          ))}
        </SkinBox>
      ))}
    </View>
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={handleClose}
      title={t('workouts.aiGeneration.title')}
      subtitle={t('workouts.aiGeneration.subtitle')}
      closable={!(isGenerating || isSaving)}
      footer={footer}
      scrollable
    >
      {draft ? renderDraft(draft) : null}
      {draft ? null : renderForm()}
    </FullScreenModal>
  );
}
