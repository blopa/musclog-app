import { Edit2, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { Button } from '@/components/theme/Button';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { AiCustomPrompt } from '@/database/models';
import { useAiCustomPrompts } from '@/hooks/useAiCustomPrompts';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';

import { AiCustomPromptEditModal } from './AiCustomPromptEditModal';
import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';

type AiCustomPromptsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function AiCustomPromptsModal({ visible, onClose }: AiCustomPromptsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { prompts, deletePrompt, togglePromptActive } = useAiCustomPrompts();

  const [editingPrompt, setEditingPrompt] = useSubModalState<AiCustomPrompt | null>(visible, null);
  const [isAddModalVisible, setIsAddModalVisible] = useSubModalVisibility(visible);
  const [promptToDelete, setPromptToDelete] = useSubModalState<AiCustomPrompt | null>(
    visible,
    null
  );
  const [isDeletingPrompt, setIsDeletingPrompt] = useState(false);

  const handleDelete = async () => {
    if (!promptToDelete) {
      return;
    }

    setIsDeletingPrompt(true);
    await flushLoadingPaint();
    try {
      await deletePrompt(promptToDelete.id);
      setPromptToDelete(null);
    } finally {
      setIsDeletingPrompt(false);
    }
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('settings.aiSettings.manageCustomPrompts')}
      headerRight={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.a11y.add')}
          onPress={() => setIsAddModalVisible(true)}
          className="h-10 w-10 items-center justify-center rounded-full active:bg-bg-tint"
        >
          <Plus size={theme.iconSize.lg} color={theme.colors.accent.primary} />
        </Pressable>
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: theme.spacing.padding.base }}
      >
        {prompts.length === 0 ? (
          <View className="flex-1 items-center justify-center py-20">
            <Text className="text-center text-text-secondary">
              {t('settings.aiSettings.noPrompts')}
            </Text>
            <View className="mt-6">
              <Button
                label={t('settings.aiSettings.addPrompt')}
                onPress={() => setIsAddModalVisible(true)}
                icon={Plus}
                variant="accent"
              />
            </View>
          </View>
        ) : (
          <View className="gap-4">
            {prompts.map((prompt) => (
              <GenericCard key={prompt.id} variant="flat">
                <View className="p-4">
                  <View className="flex-row items-center justify-between">
                    <Text
                      className="flex-1 text-lg font-semibold text-text-primary"
                      numberOfLines={1}
                    >
                      {prompt.name}
                    </Text>
                    <View className="flex-row items-center gap-2">
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('common.edit')}
                        onPress={() => setEditingPrompt(prompt)}
                        className="h-8 w-8 items-center justify-center rounded-full active:bg-bg-tint"
                      >
                        <Edit2 size={theme.iconSize.sm} color={theme.colors.text.secondary} />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('common.delete')}
                        onPress={() => setPromptToDelete(prompt)}
                        className="h-8 w-8 items-center justify-center rounded-full active:bg-bg-tint"
                      >
                        <Trash2 size={theme.iconSize.sm} color={theme.colors.status.error20} />
                      </Pressable>
                    </View>
                  </View>

                  <View className="mt-1 flex-row items-center gap-2">
                    <View
                      style={{
                        backgroundColor: theme.colors.accent.primary20,
                        borderRadius: theme.borderRadius.sm,
                        paddingHorizontal: theme.spacing.padding.sm,
                        paddingVertical: 2,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: theme.typography.fontSize.xs,
                          color: theme.colors.accent.primary,
                          fontWeight: '600',
                          textTransform: 'capitalize',
                        }}
                      >
                        {t(
                          `settings.aiSettings.promptContext${(prompt.context ?? 'general').charAt(0).toUpperCase()}${(prompt.context ?? 'general').slice(1)}`
                        )}
                      </Text>
                    </View>
                  </View>

                  <Text className="mt-2 text-sm text-text-secondary" numberOfLines={3}>
                    {prompt.content}
                  </Text>

                  <View className="mt-4 border-t border-border-light pt-2">
                    <ToggleInput
                      items={[
                        {
                          key: `toggle-${prompt.id}`,
                          label: t('settings.aiSettings.promptIsActive'),
                          value: prompt.isActive,
                          // eslint-disable-next-line @typescript-eslint/no-misused-promises
                          onValueChange: () => togglePromptActive(prompt.id),
                        },
                      ]}
                    />
                  </View>
                </View>
              </GenericCard>
            ))}
          </View>
        )}
      </ScrollView>

      <AiCustomPromptEditModal
        visible={isAddModalVisible || !!editingPrompt}
        onClose={() => {
          setIsAddModalVisible(false);
          setEditingPrompt(null);
        }}
        prompt={editingPrompt || undefined}
      />

      <ConfirmationModal
        visible={!!promptToDelete}
        onClose={() => setPromptToDelete(null)}
        onConfirm={handleDelete}
        title={t('settings.aiSettings.deletePrompt')}
        message={t('settings.aiSettings.deletePromptConfirm')}
        confirmLabel={t('common.delete')}
        variant="destructive"
        isLoading={isDeletingPrompt}
      />
    </FullScreenModal>
  );
}
