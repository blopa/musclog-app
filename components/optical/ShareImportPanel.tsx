import { Button } from 'platework/src/components/Button';
import { ProgressIndicator } from 'platework/src/components/ProgressIndicator';
import type { ReactNode } from 'react';
import { View } from 'react-native';

interface ShareImportPanelProps {
  actions: ReactNode;
  closeLabel: string;
  onClose: () => void;
  preview: ReactNode;
  saved?: ReactNode;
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
  if (saved) {
    return (
      <View className="gap-6">
        {saved}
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
