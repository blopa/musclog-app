import { Button } from 'platework/src/components/Button';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { TextInput } from 'platework/src/components/TextInput';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { DiscardChangesModal } from '@/components/modals/DiscardChangesModal';
import { AiCustomPrompt } from '@/database/models';
import { type AiCustomPromptContext } from '@/database/models/AiCustomPrompt';
import { useAiCustomPrompts } from '@/hooks/useAiCustomPrompts';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useFormBaseline } from '@/hooks/useFormBaseline';
import { useTheme } from '@/hooks/useTheme';

type AiCustomPromptEditModalProps = {
  visible: boolean;
  onClose: () => void;
  prompt?: AiCustomPrompt;
};

export function AiCustomPromptEditModal({
  visible,
  onClose,
  prompt,
}: AiCustomPromptEditModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { createPrompt, updatePrompt } = useAiCustomPrompts();

  const [name, setName] = useKeyedState(() => prompt?.name ?? '', [prompt, visible]);
  const [content, setContent] = useKeyedState(() => prompt?.content ?? '', [prompt, visible]);
  const [context, setContext] = useKeyedState<AiCustomPromptContext>(
    () => prompt?.context ?? 'general',
    [prompt, visible]
  );
  const [isActive, setIsActive] = useKeyedState(() => prompt?.isActive ?? true, [prompt, visible]);

  const isDirty = useFormBaseline(
    { name, content, context, isActive },
    { resetKeys: [prompt, visible] }
  );
  const guard = useDiscardGuard({ visible, isDirty, onDiscard: onClose });

  const handleSave = async () => {
    if (prompt) {
      await updatePrompt(prompt.id, { name, content, context, isActive });
    } else {
      await createPrompt(name, content, isActive, context);
    }

    onClose();
  };

  const isSaveDisabled = !name.trim() || !content.trim();

  const contextOptions = [
    { label: t('settings.aiSettings.promptContextGeneral'), value: 'general' },
    { label: t('settings.aiSettings.promptContextNutrition'), value: 'nutrition' },
    { label: t('settings.aiSettings.promptContextExercise'), value: 'exercise' },
  ];

  return (
    <BottomPopUp
      visible={visible}
      onClose={guard.requestClose}
      title={prompt ? t('settings.aiSettings.editPrompt') : t('settings.aiSettings.addPrompt')}
      footer={
        <View className="flex-row gap-4">
          <Button
            label={t('common.cancel')}
            onPress={guard.requestClose}
            variant="outline"
            width="flex-1"
          />
          <Button
            label={t('settings.aiSettings.savePrompt')}
            onPress={handleSave}
            disabled={isSaveDisabled}
            variant="accent"
            width="flex-1"
          />
        </View>
      }
    >
      <View className="gap-6 p-6">
        <TextInput
          label={t('settings.aiSettings.promptName')}
          value={name}
          onChangeText={setName}
          placeholder={t('settings.aiSettings.promptNamePlaceholder')}
          required
        />

        <TextInput
          label={t('settings.aiSettings.promptContent')}
          value={content}
          onChangeText={setContent}
          placeholder={t('settings.aiSettings.promptContentPlaceholder')}
          multiline
          numberOfLines={6}
          required
        />

        <View className="gap-2">
          <Text className="text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
            {t('settings.aiSettings.promptContext')}
          </Text>
          <SegmentedControl
            options={contextOptions}
            value={context}
            onValueChange={(v) => setContext(v as AiCustomPromptContext)}
            variant="outline"
          />
        </View>

        <ToggleInput
          items={[
            {
              key: 'is-active',
              label: t('settings.aiSettings.promptIsActive'),
              value: isActive,
              onValueChange: setIsActive,
            },
          ]}
        />
      </View>
      <DiscardChangesModal {...guard.confirmationProps} />
    </BottomPopUp>
  );
}
