import { QrCode, ScanLine } from 'lucide-react-native';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SecretInput } from 'platework/src/components/SecretInput';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { useHasCamera } from '@/components/CameraView';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';

import { FullScreenModal } from './FullScreenModal';
import { OpticalReceiveModal } from './OpticalReceiveModal';
import { OpticalSendModal } from './OpticalSendModal';

interface OpticalTransferModalProps {
  visible: boolean;
  onClose: () => void;
}

export function OpticalTransferModal({ visible, onClose }: OpticalTransferModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { requireExportEncryption } = useDebouncedSettings();
  const hasCamera = useHasCamera();

  const [sendVisible, setSendVisible] = useSubModalVisibility(visible);
  const [receiveVisible, setReceiveVisible] = useSubModalVisibility(visible);
  const [passphrase, setPassphrase] = useState('');

  const passphraseRequired = Boolean(requireExportEncryption);
  const canSend = !passphraseRequired || passphrase.length > 0;

  return (
    <FullScreenModal
      onClose={onClose}
      subtitle={t('opticalTransfer.subtitle')}
      title={t('opticalTransfer.title')}
      visible={visible}
    >
      <View className="gap-6 px-4 py-6">
        <Text className="text-sm text-text-secondary">{t('opticalTransfer.explainer')}</Text>

        <View className="gap-3">
          <ListGroup>
            <SettingsCard
              icon={<QrCode color={theme.colors.accent.primary} size={theme.iconSize.xl} />}
              onPress={() => canSend && setSendVisible(true)}
              subtitle={t('opticalTransfer.sendCardSubtitle')}
              title={t('opticalTransfer.sendCard')}
            />
            {hasCamera ? (
              <SettingsCard
                icon={<ScanLine color={theme.colors.accent.primary} size={theme.iconSize.xl} />}
                onPress={() => setReceiveVisible(true)}
                subtitle={t('opticalTransfer.receiveCardSubtitle')}
                title={t('opticalTransfer.receiveCard')}
              />
            ) : null}
          </ListGroup>
        </View>

        <View className="gap-2">
          <SecretInput
            label={
              passphraseRequired
                ? t('opticalTransfer.passphraseRequired')
                : t('opticalTransfer.passphraseOptional')
            }
            onChangeText={setPassphrase}
            value={passphrase}
          />
          <Text className="text-xs text-text-tertiary">{t('opticalTransfer.passphraseHint')}</Text>
          {passphraseRequired && !canSend ? (
            <Text className="text-xs" style={{ color: theme.colors.status.warning }}>
              {t('opticalTransfer.passphraseRequiredHint')}
            </Text>
          ) : null}
        </View>

        {Platform.OS === 'web' ? (
          <Text className="text-xs text-text-tertiary">{t('opticalTransfer.webNote')}</Text>
        ) : null}
      </View>

      <OpticalSendModal
        onClose={() => setSendVisible(false)}
        passphrase={passphrase || undefined}
        visible={sendVisible}
      />
      <OpticalReceiveModal onClose={() => setReceiveVisible(false)} visible={receiveVisible} />
    </FullScreenModal>
  );
}
