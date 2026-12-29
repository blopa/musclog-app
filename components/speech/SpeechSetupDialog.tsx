import { Button } from 'platework/src/components/Button';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { CenteredModal } from '@/components/modals/CenteredModal';
import { SpeechRecognitionSettingsModal } from '@/components/modals/SpeechRecognitionSettingsModal';
import { SPEECH_MODELS, type SpeechModelId } from '@/constants/speechModels';
import { useSnackbar } from '@/context/SnackbarContext';
import { useSpeechAvailability } from '@/hooks/useSpeechAvailability';
import { useSpeechLanguageDownload } from '@/hooks/useSpeechLanguageDownload';
import { useStorageSizeFormatter } from '@/hooks/useStorageSizeFormatter';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { localSpeechModelStores } from '@/services/localModels/modelStore';
import { totalDownloadBytes } from '@/utils/localModels/install';
import type { SpeechReadiness, SpeechUnavailableReason } from '@/utils/speechAvailability';

export const SPEECH_UNAVAILABLE_KEYS: Record<SpeechUnavailableReason, string> = {
  platform: 'speechRecognition.unavailable.platform',
  systemNoService: 'speechRecognition.unavailable.systemNoService',
  systemNotOnDevice: 'speechRecognition.unavailable.systemNotOnDevice',
  localUnsupported: 'speechRecognition.unavailable.localUnsupported',
  localNotInstalled: 'speechRecognition.unavailable.localNotInstalled',
};

const NO_DOWNLOAD_SELECTION = { withProjector: false };

type SpeechSetupDialogProps = {
  visible: boolean;
  onClose: () => void;
};

export function SpeechSetupDialog({ visible, onClose }: SpeechSetupDialogProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const formatSize = useStorageSizeFormatter();
  const availability = useSpeechAvailability();
  const downloadLanguage = useSpeechLanguageDownload();
  const [settingsVisible, setSettingsVisible] = useSubModalVisibility(visible);
  const openedWith = useRef<SpeechReadiness | null>(null);
  const { readiness, reason } = availability;
  const model: SpeechModelId | null = availability.model;

  useEffect(() => {
    if (!visible) {
      openedWith.current = null;

      return;
    }

    openedWith.current ??= readiness;
    if (readiness === 'ready' && openedWith.current !== 'ready') {
      openedWith.current = 'ready';
      showSnackbar('success', t('speechRecognition.setup.ready'));
      onClose();
    }
  }, [onClose, readiness, showSnackbar, t, visible]);

  const textSecondary = {
    color: theme.colors.text.secondary,
    fontSize: theme.typography.fontSize.sm,
  };
  const dismiss = (
    <Button
      label={t('speechRecognition.setup.notNow')}
      variant="outline"
      width="full"
      onPress={onClose}
    />
  );

  let body = null;
  let footer = dismiss;
  if (readiness === 'needsDownload' && model) {
    const manifest = SPEECH_MODELS[model];
    body = (
      <View className="gap-4">
        <Text style={textSecondary}>
          {t('speechRecognition.setup.downloadMessage', {
            name: manifest.displayName,
            size: formatSize(totalDownloadBytes(manifest, NO_DOWNLOAD_SELECTION)),
          })}
        </Text>
        <LocalModelCard
          store={localSpeechModelStores[model]}
          variant="speech"
          selection={NO_DOWNLOAD_SELECTION}
        />
      </View>
    );
  } else if (readiness === 'needsSystemLanguage') {
    body = <Text style={textSecondary}>{t('speechRecognition.setup.languageMessage')}</Text>;
    footer = (
      <View className="gap-3">
        <Button
          label={t('voiceInput.downloadLanguage')}
          variant="accent"
          width="full"
          onPress={() => {
            void downloadLanguage();
            onClose();
          }}
        />
        {dismiss}
      </View>
    );
  } else if (readiness === 'unavailable' && reason) {
    body = <Text style={textSecondary}>{t(SPEECH_UNAVAILABLE_KEYS[reason])}</Text>;
    footer = (
      <View className="gap-3">
        <Button
          label={t('speechRecognition.setup.settings')}
          variant="accent"
          width="full"
          onPress={() => setSettingsVisible(true)}
        />
        {dismiss}
      </View>
    );
  }

  return (
    <CenteredModal
      visible={visible}
      onClose={onClose}
      title={t('speechRecognition.setup.title')}
      footer={footer}
      scrollable
    >
      {body}
      <SpeechRecognitionSettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
      />
    </CenteredModal>
  );
}
