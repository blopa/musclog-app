import { Timer, TimerOff } from 'lucide-react-native';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { SETTINGS } from '@/constants/settingDefinitions';
import { VOICE_AUTO_SEND_OPTIONS, type VoiceAutoSendSeconds } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';

type VoiceAutoSendPickerProps = {
  parentVisible: boolean;
};

export function VoiceAutoSendPicker({ parentVisible }: VoiceAutoSendPickerProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { voiceAutoSendSeconds } = useSettings();
  const [isMenuVisible, setIsMenuVisible] = useSubModalVisibility(parentVisible);

  const labelFor = (seconds: VoiceAutoSendSeconds) =>
    seconds === 0
      ? t('voiceInput.autoSend.off')
      : t('voiceInput.autoSend.seconds', { seconds: formatInteger(seconds) });

  const choose = (seconds: VoiceAutoSendSeconds) => {
    SettingsService.set(SETTINGS.voiceAutoSendSeconds, seconds).catch((error: unknown) =>
      handleError(error, 'VoiceAutoSendPicker.save')
    );
  };

  return (
    <View>
      <SettingsCard
        icon={<Timer size={theme.iconSize.xl} color={theme.colors.text.primary} />}
        title={t('voiceInput.autoSend.title')}
        subtitle={labelFor(voiceAutoSendSeconds)}
        onPress={() => setIsMenuVisible(true)}
      />
      <BottomPopUpMenu
        visible={isMenuVisible}
        onClose={() => setIsMenuVisible(false)}
        title={t('voiceInput.autoSend.title')}
        subtitle={t('voiceInput.autoSend.hint')}
        items={VOICE_AUTO_SEND_OPTIONS.map((seconds) => ({
          icon: seconds === 0 ? TimerOff : Timer,
          title: labelFor(seconds),
          selected: seconds === voiceAutoSendSeconds,
          onPress: () => choose(seconds),
        }))}
      />
    </View>
  );
}
