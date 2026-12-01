import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { CenteredModal } from '@/components/modals/CenteredModal';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import type { LocalModelManifest } from '@/constants/localModels';
import { useStorageSizeFormatter } from '@/hooks/useStorageSizeFormatter';
import { useTheme } from '@/hooks/useTheme';
import type { ImportFailure, ImportResult } from '@/services/localModels/modelStore';
import type { PickedModelFile } from '@/utils/localModels/importMatch';
import { modelRevisionPageUrl } from '@/utils/localModels/install';
import { pickModelFiles } from '@/utils/pickModelFiles';

const IMPORT_ERROR_KEYS: Record<ImportFailure, string> = {
  noModelFile: 'onDeviceAi.model.import.errors.noModelFile',
  unknownFile: 'onDeviceAi.model.import.errors.unknownFile',
  duplicate: 'onDeviceAi.model.import.errors.duplicate',
  busy: 'onDeviceAi.model.import.errors.busy',
  noSpace: 'onDeviceAi.model.import.errors.noSpace',
  checksum: 'onDeviceAi.model.import.errors.checksum',
  storage: 'onDeviceAi.model.import.errors.storage',
  unsupported: 'onDeviceAi.model.import.errors.unsupported',
};

type ImportModelSheetProps = {
  visible: boolean;
  onClose: () => void;
  manifest: LocalModelManifest;
  onImport: (picked: PickedModelFile[]) => Promise<ImportResult>;
};

export function ImportModelSheet({ visible, onClose, manifest, onImport }: ImportModelSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const formatSize = useStorageSizeFormatter();
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const textSecondary = {
    color: theme.colors.text.secondary,
    fontSize: theme.typography.fontSize.sm,
  };

  const handlePick = async () => {
    const picked = await pickModelFiles();
    if (!picked) {
      return;
    }

    setBusy(true);
    setErrorKey(null);
    const result = await onImport(picked);
    setBusy(false);
    if (result.ok) {
      onClose();
      return;
    }

    setErrorKey(IMPORT_ERROR_KEYS[result.reason]);
  };

  return (
    <CenteredModal
      visible={visible}
      onClose={onClose}
      title={t('onDeviceAi.model.import.title')}
      footer={
        <Button
          label={t('onDeviceAi.model.import.pick')}
          variant="accent"
          width="full"
          disabled={busy}
          onPress={() => void handlePick()}
        />
      }
    >
      <View className="gap-3">
        <Text style={textSecondary}>{t('onDeviceAi.model.import.body')}</Text>
        <Text
          style={{
            color: theme.colors.text.primary,
            fontWeight: theme.typography.fontWeight.semibold,
          }}
        >
          {t('onDeviceAi.model.import.filesLabel')}
        </Text>
        {manifest.files.map((file) => {
          const name = file.path.split('/').pop() ?? file.path;
          return (
            <View key={file.path} className="gap-1">
              <Text className="tabular-nums" style={textSecondary}>
                {t('onDeviceAi.model.import.sizeLine', { name, size: formatSize(file.bytes) })}
              </Text>
              {file.optional ? (
                <Text style={textSecondary}>{t('onDeviceAi.model.import.optionalFile')}</Text>
              ) : null}
            </View>
          );
        })}
        <TextButton
          label={t('onDeviceAi.model.import.getFiles')}
          onPress={() => void Linking.openURL(modelRevisionPageUrl(manifest))}
        />
        {errorKey ? (
          <Text
            accessibilityRole="alert"
            style={{ ...textSecondary, color: theme.colors.status.error }}
          >
            {t(errorKey)}
          </Text>
        ) : null}
      </View>
    </CenteredModal>
  );
}
