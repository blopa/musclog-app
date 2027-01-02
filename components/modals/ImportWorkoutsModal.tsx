import { FieldSurface } from 'platework/src/skin/FieldSurface';
import { SkinBox, SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { isPlated } from 'platework/src/theme/skin';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { ExerciseService } from '@/database/services/ExerciseService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import AiService from '@/services/AiService';
import type { ParsedWorkout } from '@/utils/coachAI';
import { parsePastWorkouts } from '@/utils/coachFeatures';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';

type ImportWorkoutsModalProps = {
  visible: boolean;
  onClose: () => void;
  onParsed: (workouts: ParsedWorkout[]) => void;
};

export function ImportWorkoutsModal({ visible, onClose, onParsed }: ImportWorkoutsModalProps) {
  const theme = useTheme();
  const primaryInk = useSkinInk('primary', theme.colors.text.onAccent);
  const { t } = useTranslation();
  const [rawText, setRawText] = useSubModalState(visible, '');
  const [isProcessing, setIsProcessing] = useState(false);

  const requestRef = useRef<AbortController | null>(null);

  useKeepScreenAwake('import-workouts', visible && isProcessing);

  const handleDiscard = useCallback(() => {
    requestRef.current?.abort();
    setRawText('');
    onClose();
  }, [onClose, setRawText]);

  const guard = useDiscardGuard({
    visible,
    isDirty: rawText.trim() !== '',
    onDiscard: handleDiscard,
  });

  const handleProcessText = useCallback(async () => {
    if (!rawText.trim()) {
      showSnackbar('error', t('workout.import.emptyData'));
      return;
    }

    setIsProcessing(true);
    const request = new AbortController();
    requestRef.current = request;
    try {
      const aiConfig = await AiService.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('ai.settings.notConfigured'));
        return;
      }

      const exercises = await ExerciseService.getAllExercises();
      const exerciseNames = exercises.map((e) => e.name ?? '').filter(Boolean);
      const parsed = await parsePastWorkouts(
        { ...aiConfig, signal: request.signal },
        rawText.trim(),
        exerciseNames
      );

      if (request.signal.aborted) {
        return;
      }

      if (!parsed || parsed.length === 0) {
        showSnackbar('error', t('workout.import.processingFailed'));
        return;
      }

      setRawText('');
      onParsed(parsed);
    } catch (error) {
      handleError(error, 'ImportWorkoutsModal.handleProcess', {
        snackbarMessage: t('workout.import.processingFailed'),
      });
    } finally {
      setIsProcessing(false);
    }
  }, [rawText, setRawText, t, onParsed]);

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      title={t('workout.import.importWorkouts')}
      scrollable={false}
    >
      <KeyboardAwareScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        bottomOffset={16}
      >
        <View className="flex-1 px-4 py-6">
          <Text className="mb-4 text-sm text-text-secondary">
            {t('workout.import.instructions')}
          </Text>

          {isPlated(theme.skin) ? (
            <FieldSurface className="mb-4" faceClassName="p-4">
              <TextInput
                accessibilityLabel={t('workout.import.pasteWorkoutDataPlaceholder')}
                value={rawText}
                onChangeText={setRawText}
                placeholder={t('workout.import.pasteWorkoutDataPlaceholder')}
                placeholderTextColor={theme.colors.text.tertiary}
                multiline
                numberOfLines={8}
                className="text-base text-text-primary"
                style={{ textAlignVertical: 'top' }}
                editable={!isProcessing}
              />
            </FieldSurface>
          ) : (
            <TextInput
              accessibilityLabel={t('workout.import.pasteWorkoutDataPlaceholder')}
              value={rawText}
              onChangeText={setRawText}
              placeholder={t('workout.import.pasteWorkoutDataPlaceholder')}
              placeholderTextColor={theme.colors.text.tertiary}
              multiline
              numberOfLines={8}
              className="mb-4 rounded-control p-4 text-base text-text-primary"
              style={{
                backgroundColor: theme.colors.background.card,
                borderWidth: theme.borderWidth.thin,
                borderColor: theme.colors.border.light,
                textAlignVertical: 'top',
              }}
              editable={!isProcessing}
            />
          )}

          <SkinBox tone="warning" className="mb-6 rounded-card bg-tint-warning p-4">
            <Text className="mb-2 text-xs font-semibold text-status-warning">
              {t('workout.import.supportedFormats')}
            </Text>
            <Text className="text-xs text-text-secondary">{t('workout.import.formatInfo')}</Text>
          </SkinBox>

          <AiOutputNotice kind="import" />

          <Text className="mb-4 text-xs text-text-tertiary">
            {t('common.labelColonValue', {
              label: t('workout.import.characters'),
              value: String(rawText.length),
            })}
          </Text>
        </View>
      </KeyboardAwareScrollView>

      <View className="border-t px-4 py-4" style={{ borderColor: theme.colors.border.light }}>
        <SkinPressable
          tone="primary"
          accessibilityRole="button"
          onPress={handleProcessText}
          disabled={!rawText.trim() || isProcessing}
          className="mb-2 rounded-control px-4 py-3"
          style={{
            backgroundColor: theme.colors.accent.primary,
            opacity: !rawText.trim() || isProcessing ? 0.5 : 1,
          }}
        >
          {isProcessing ? (
            <View className="flex-row items-center justify-center gap-2">
              <ActivityIndicator color={primaryInk} size="small" />
              <Text className="font-semibold" style={{ color: primaryInk }}>
                {t('workout.import.processing')}
              </Text>
            </View>
          ) : (
            <Text className="text-center font-semibold" style={{ color: primaryInk }}>
              {t('workoutImport.unit.continue')}
            </Text>
          )}
        </SkinPressable>

        <SkinPressable
          accessibilityRole="button"
          onPress={guard.requestClose}
          disabled={isProcessing}
          className="rounded-control border px-4 py-3"
          style={{
            borderColor: theme.colors.border.light,
            opacity: isProcessing ? 0.5 : 1,
          }}
        >
          <Text className="text-center font-semibold text-text-primary">{t('common.cancel')}</Text>
        </SkinPressable>
      </View>
      <DiscardChangesModal {...guard.confirmationProps} />
    </FullScreenModal>
  );
}
