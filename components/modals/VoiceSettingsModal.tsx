import { Mic } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { LocalModelCard } from '@/components/localModels/LocalModelCard';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { VoiceAutoSendPicker } from '@/components/settings/VoiceAutoSendPicker';
import { VoiceToolsSheet } from '@/components/settings/VoiceToolsSheet';
import { SPEECH_UNAVAILABLE_KEYS } from '@/components/speech/SpeechSetupDialog';
import { SETTINGS } from '@/constants/settingDefinitions';
import {
  SPEECH_ENGINE_CHOICES,
  SPEECH_LOCAL_MODEL_CHOICES,
  type SpeechEngineChoice,
  type SpeechLocalModelChoice,
} from '@/constants/settings';
import { SPEECH_MODEL_IDS, SPEECH_MODELS, type SpeechModelId } from '@/constants/speechModels';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useSpeechAvailability } from '@/hooks/useSpeechAvailability';
import { useSpeechLanguageDownload } from '@/hooks/useSpeechLanguageDownload';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { localSpeechModelStores } from '@/services/localModels/modelStore';
import { speechModelDeviceOk } from '@/services/speech/speechAvailabilityService';
import {
  isSpeechReady,
  type SpeechAvailability,
  type SpeechProvider,
} from '@/utils/speechAvailability';

const ENGINE_LABEL_KEYS: Record<SpeechEngineChoice, string> = {
  auto: 'speechRecognition.engine.auto',
  system: 'speechRecognition.engine.system',
  local: 'speechRecognition.engine.local',
};

const ENGINE_HINT_KEYS: Record<SpeechEngineChoice, string> = {
  auto: 'speechRecognition.engine.autoHint',
  system: 'speechRecognition.engine.systemHint',
  local: 'speechRecognition.engine.localHint',
};

const MODEL_OPTION_KEYS: Record<SpeechLocalModelChoice, string> = {
  auto: 'speechRecognition.models.option.auto',
  tiny: 'speechRecognition.models.option.tiny',
  base: 'speechRecognition.models.option.base',
  small: 'speechRecognition.models.option.small',
};

const MODEL_NOTE_KEYS: Record<SpeechModelId, string> = {
  tiny: 'speechRecognition.models.note.tiny',
  base: 'speechRecognition.models.note.base',
  small: 'speechRecognition.models.note.small',
};

const NO_PROJECTOR = { withProjector: false };

const READY_STATUS_KEYS: Record<SpeechProvider, string> = {
  system: 'speechRecognition.status.ready.system',
  browser: 'speechRecognition.status.ready.browser',
  local: 'speechRecognition.status.ready.local',
};

function statusKey(availability: SpeechAvailability): string {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (availability.readiness) {
    case 'ready':
      return READY_STATUS_KEYS[availability.provider ?? 'system'];
    case 'needsDownload':
      return 'speechRecognition.status.needsDownload';
    case 'needsSystemLanguage':
      return 'speechRecognition.status.needsSystemLanguage';
    default:
      return 'speechRecognition.status.unavailable';
  }
}

type VoiceSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function VoiceSettingsModal({ visible, onClose }: VoiceSettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { speechEngine, speechLocalModel, isAiConfigured } = useSettings();
  const [isVoiceToolsVisible, setIsVoiceToolsVisible] = useSubModalVisibility(visible);
  const availability = useSpeechAvailability();
  const downloadLanguage = useSpeechLanguageDownload();
  const isNative = Platform.OS !== 'web';
  const models = SPEECH_MODEL_IDS.filter(speechModelDeviceOk);
  const textSecondary = {
    color: theme.colors.text.secondary,
    fontSize: theme.typography.fontSize.sm,
  };
  const sectionTitle = {
    color: theme.colors.text.primary,
    fontSize: theme.typography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.semibold,
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('speechRecognition.settings.title')}
    >
      <View className="gap-6 px-4 py-6" style={{ minHeight: '100%' }}>
        <View className="gap-1" testID="speech-status">
          <Text style={sectionTitle}>{t('speechRecognition.status.heading')}</Text>
          <Text style={textSecondary}>
            {t(statusKey(availability), {
              name: availability.model ? SPEECH_MODELS[availability.model].displayName : '',
            })}
          </Text>
          {availability.reason ? (
            <Text style={textSecondary}>{t(SPEECH_UNAVAILABLE_KEYS[availability.reason])}</Text>
          ) : null}
        </View>

        {isSpeechReady(availability) ? (
          <View className="gap-2">
            <Text style={sectionTitle}>{t('voiceInput.tools.sectionTitle')}</Text>
            <ListGroup>
              {isAiConfigured ? (
                <SettingsCard
                  icon={<Mic size={theme.iconSize.xl} color={theme.colors.text.primary} />}
                  title={t('voiceInput.tools.rowTitle')}
                  subtitle={t('voiceInput.tools.rowDescription')}
                  onPress={() => setIsVoiceToolsVisible(true)}
                />
              ) : null}
              <VoiceAutoSendPicker parentVisible={visible} />
            </ListGroup>
          </View>
        ) : null}

        {isNative ? (
          <View className="gap-2">
            <Text style={sectionTitle}>{t('speechRecognition.engine.heading')}</Text>
            <SegmentedControl
              variant="pill"
              fullWidth
              value={speechEngine}
              options={SPEECH_ENGINE_CHOICES.map((choice) => ({
                value: choice,
                label: t(ENGINE_LABEL_KEYS[choice]),
              }))}
              onValueChange={(value) =>
                void SettingsService.set(SETTINGS.speechEngine, value as SpeechEngineChoice)
              }
            />
            <Text style={textSecondary}>{t(ENGINE_HINT_KEYS[speechEngine])}</Text>
          </View>
        ) : null}

        {isNative && Platform.OS === 'android' ? (
          <View className="gap-2">
            <Text style={sectionTitle}>{t('speechRecognition.systemLanguage.heading')}</Text>
            <Text style={textSecondary}>{t('speechRecognition.systemLanguage.description')}</Text>
            <Button
              label={t('voiceInput.downloadLanguage')}
              variant="outline"
              width="full"
              onPress={() => void downloadLanguage()}
            />
          </View>
        ) : null}

        {isNative ? (
          <View className="gap-3">
            <Text style={sectionTitle}>{t('speechRecognition.models.heading')}</Text>
            <Text style={textSecondary}>{t('speechRecognition.models.description')}</Text>
            {models.length === 0 ? (
              <Text style={textSecondary}>{t('speechRecognition.models.noneFit')}</Text>
            ) : (
              <>
                <View className="gap-2">
                  <Text style={textSecondary}>{t('speechRecognition.models.preferred')}</Text>
                  <SegmentedControl
                    variant="pill"
                    fullWidth
                    value={speechLocalModel}
                    options={SPEECH_LOCAL_MODEL_CHOICES.filter(
                      (choice) => choice === 'auto' || models.includes(choice)
                    ).map((choice) => ({
                      value: choice,
                      label: t(MODEL_OPTION_KEYS[choice]),
                    }))}
                    onValueChange={(value) =>
                      void SettingsService.set(
                        SETTINGS.speechLocalModel,
                        value as SpeechLocalModelChoice
                      )
                    }
                  />
                </View>
                {models.map((id) => (
                  <LocalModelCard
                    key={id}
                    store={localSpeechModelStores[id]}
                    variant="speech"
                    selection={NO_PROJECTOR}
                    note={t(MODEL_NOTE_KEYS[id])}
                    allowDelete
                  />
                ))}
              </>
            )}
          </View>
        ) : null}
      </View>
      <VoiceToolsSheet
        visible={isVoiceToolsVisible}
        onClose={() => setIsVoiceToolsVisible(false)}
      />
    </FullScreenModal>
  );
}
