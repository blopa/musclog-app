import { Button } from 'platework/src/components/Button';
import { TextButton } from 'platework/src/components/TextButton';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { CenteredModal } from '@/components/modals/CenteredModal';
import type { LocalModelManifest } from '@/constants/localModels';
import { useStorageSizeFormatter } from '@/hooks/useStorageSizeFormatter';
import { useTheme } from '@/hooks/useTheme';
import type { ImportRefusal, ImportResult } from '@/services/localModels/modelStore';
import { handleError } from '@/utils/handleError';
import { fileBasename, type PickedModelFile } from '@/utils/localModels/importMatch';
import { modelRevisionPageUrl } from '@/utils/localModels/install';
import { pickModelFiles } from '@/utils/pickModelFiles';

const IMPORT_ERROR_KEYS: Record<ImportRefusal, string> = {
  noModelFile: 'onDeviceAi.model.import.errors.noModelFile',
  missingFile: 'onDeviceAi.model.import.errors.missingFile',
  unknownFile: 'onDeviceAi.model.import.errors.unknownFile',
  duplicate: 'onDeviceAi.model.import.errors.duplicate',
  busy: 'onDeviceAi.model.import.errors.busy',
  noSpace: 'onDeviceAi.model.import.errors.noSpace',
  wrongSize: 'onDeviceAi.model.import.errors.wrongSize',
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

  const handleClose = () => {
    setErrorKey(null);
    onClose();
  };

  const handlePick = async () => {
    setBusy(true);
    setErrorKey(null);
    try {
      const picked = await pickModelFiles();
      if (!picked) {
        return;
      }

      const result = await onImport(picked);
      if (result.ok) {
        handleClose();
        return;
      }

      setErrorKey(IMPORT_ERROR_KEYS[result.reason]);
    } catch (error) {
      handleError(error, 'localModels.importPick', { showSnackbar: false });
      setErrorKey(IMPORT_ERROR_KEYS.storage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <CenteredModal
      visible={visible}
      onClose={handleClose}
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
          const name = fileBasename(file.path);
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
