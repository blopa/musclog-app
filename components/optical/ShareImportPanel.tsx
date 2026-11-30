import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Button } from '@/components/theme/Button';
import { ProgressIndicator } from '@/components/theme/ProgressIndicator';
import { useTheme } from '@/hooks/useTheme';

interface ShareImportPanelProps {
  actions: ReactNode;
  closeLabel: string;
  onClose: () => void;
  preview: ReactNode;
  saved?: { detail?: string; title: string };
  savingMessage: string;
  isSaving: boolean;
}

export function ShareImportPanel({
  actions,
  closeLabel,
  isSaving,
  onClose,
  preview,
  saved,
  savingMessage,
}: ShareImportPanelProps) {
  const theme = useTheme();

  if (saved) {
    return (
      <View className="gap-4">
        <Text
          className="text-center text-lg font-semibold"
          style={{ color: theme.colors.status.success }}
        >
          {saved.title}
        </Text>
        {saved.detail ? (
          <Text className="text-center text-sm text-text-secondary">{saved.detail}</Text>
        ) : null}
        <Button label={closeLabel} onPress={onClose} size="sm" variant="accent" width="full" />
      </View>
    );
  }

  return (
    <>
      {preview}
      {isSaving ? <ProgressIndicator message={savingMessage} /> : actions}
    </>
  );
}
