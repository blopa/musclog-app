import { Bug } from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AppLockSettings } from '@/components/lock/AppLockSettings';
import { SETTING_ROWS } from '@/constants/settingRows';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { isAppLockSupported } from '@/utils/appLock';
import { inBackground } from '@/utils/inBackground';

import { FullScreenModal } from './FullScreenModal';

type PrivacySettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function PrivacySettingsModal({ visible, onClose }: PrivacySettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { anonymousBugReport } = useSettings();

  const crashReportItems = [
    {
      key: 'bug-report',
      label: t(SETTING_ROWS.anonymousBugReport.titleKey),
      subtitle: t(SETTING_ROWS.anonymousBugReport.descriptionKey),
      icon: (
        <IconBadge
          icon={Bug}
          color={theme.colors.status.purple}
          backgroundColor={theme.colors.tint.purple20}
          size={theme.size['10']}
          iconSize={theme.iconSize.xl}
          radius={theme.borderRadius.sm}
          tone="lilac"
        />
      ),
      value: anonymousBugReport,
      onValueChange: (value: boolean) =>
        inBackground(
          SettingsService.setAnonymousBugReport(value),
          'PrivacySettingsModal.setAnonymousBugReport'
        ),
    },
  ];

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t(
        isAppLockSupported ? 'settings.privacySettings.title' : 'settings.privacySettings.titleWeb'
      )}
    >
      <View className="gap-8 px-4 py-6">
        {isAppLockSupported ? (
          <View className="gap-4">
            <View>
              <SectionLabel className="mb-2 px-1">{t('lock.settings.title')}</SectionLabel>
              <AppLockSettings />
            </View>
            <Text className="text-xs text-text-tertiary">{t('lock.settings.note')}</Text>
          </View>
        ) : null}
        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.privacySettings.crashReports')}
          </SectionLabel>
          <ToggleInput items={crashReportItems} />
        </View>
      </View>
    </FullScreenModal>
  );
}
