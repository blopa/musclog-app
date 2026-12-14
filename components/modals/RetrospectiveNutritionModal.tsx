import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { SkinBox, SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import AiService from '@/services/AiService';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { parseRetrospectiveNutrition } from '@/utils/coachFeatures';
import { handleError } from '@/utils/handleError';
import { isPlated } from '@/utils/skin';
import { showSnackbar } from '@/utils/snackbarService';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';

type RetrospectiveNutritionModalProps = {
  visible: boolean;
  onClose: () => void;
  targetDate?: Date;
  onNutritionEntered?: (entries: any[]) => void;
};

// TODO: improve UI, remove mocked data and implement usage of this component
export function RetrospectiveNutritionModal({
  visible,
  onClose,
  targetDate = new Date(),
  onNutritionEntered,
}: RetrospectiveNutritionModalProps) {
  const theme = useTheme();
  const primaryInk = useSkinInk('primary', theme.colors.text.onAccent);
  const { t } = useTranslation();
  const [description, setDescription] = useSubModalState(visible, '');
  const [isProcessing, setIsProcessing] = useState(false);

  useKeepScreenAwake('retrospective-nutrition', visible && isProcessing);

  const handleProcessDescription = useCallback(async () => {
    if (!description.trim()) {
      showSnackbar('error', t('nutrition.emptyDescription'));
      return;
    }

    setIsProcessing(true);
    try {
      const aiConfig = await AiService.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('ai.settings.notConfigured'));
        setIsProcessing(false);
        return;
      }

      const targetDateStr = formatLocalCalendarDayIso(targetDate);
      const parsed = await parseRetrospectiveNutrition(aiConfig, description.trim(), targetDateStr);
      if (!parsed || parsed.length === 0) {
        showSnackbar('error', t('nutrition.processingFailed'));
        setIsProcessing(false);
        return;
      }

      onNutritionEntered?.(parsed);
      onClose();
    } catch (error) {
      handleError(error, 'RetrospectiveNutritionModal.handleProcess', {
        snackbarMessage: t('nutrition.processingFailed'),
      });
    } finally {
      setIsProcessing(false);
    }
  }, [description, targetDate, t, onNutritionEntered, onClose]);

  const handleDiscard = useCallback(() => {
    setDescription('');
    onClose();
  }, [onClose, setDescription]);

  const guard = useDiscardGuard({
    visible,
    isDirty: description.trim() !== '',
    onDiscard: handleDiscard,
  });

  const dateString = targetDate.toLocaleDateString();

  return (
    <FullScreenModal
      visible={visible}
      onClose={guard.requestClose}
      title={t('nutrition.logPastDay')}
      scrollable={false}
    >
      <KeyboardAwareScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        bottomOffset={16}
      >
        <View className="flex-1 px-4 py-6">
          <SkinBox
            className="mb-6 rounded-card p-4"
            style={{ backgroundColor: theme.colors.background.card }}
          >
            <Text className="text-xs font-medium text-text-secondary">
              {t('nutrition.dateLabel')}
            </Text>
            <Text className="mt-1 text-lg font-semibold text-text-primary">{dateString}</Text>
          </SkinBox>

          <Text className="mb-4 text-sm text-text-secondary">
            {t('nutrition.retrospectiveInstructions')}
          </Text>

          {isPlated(theme.skin) ? (
            <FieldSurface className="mb-4" faceClassName="p-4">
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder={t('nutrition.mealDescriptionPlaceholder')}
                placeholderTextColor={theme.colors.text.tertiary}
                multiline
                numberOfLines={6}
                className="text-base text-text-primary"
                style={{ textAlignVertical: 'top' }}
                editable={!isProcessing}
              />
            </FieldSurface>
          ) : (
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder={t('nutrition.mealDescriptionPlaceholder')}
              placeholderTextColor={theme.colors.text.tertiary}
              multiline
              numberOfLines={6}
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

          <SkinBox tone="info" className="mb-6 rounded-card bg-status-info/10 p-4">
            <Text className="mb-2 text-xs font-semibold text-status-info">
              {t('nutrition.example')}
            </Text>
            <Text className="text-xs text-text-secondary">
              {t('nutrition.retrospectiveExample')}
            </Text>
          </SkinBox>
        </View>
      </KeyboardAwareScrollView>

      <View className="border-t px-4 py-4" style={{ borderColor: theme.colors.border.light }}>
        <SkinPressable
          tone="primary"
          onPress={handleProcessDescription}
          disabled={!description.trim() || isProcessing}
          className="mb-2 rounded-control px-4 py-3"
          style={{
            backgroundColor: theme.colors.accent.primary,
            opacity: !description.trim() || isProcessing ? 0.5 : 1,
          }}
        >
          {isProcessing ? (
            <View className="flex-row items-center justify-center gap-2">
              <ThemedActivityIndicator color={primaryInk} size="small" />
              <Text className="font-semibold" style={{ color: primaryInk }}>
                {t('nutrition.processing')}
              </Text>
            </View>
          ) : (
            <Text className="text-center font-semibold" style={{ color: primaryInk }}>
              {t('nutrition.analyze')}
            </Text>
          )}
        </SkinPressable>

        <SkinPressable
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
