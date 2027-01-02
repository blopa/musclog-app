import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { AnimatedContent } from 'platework/src/components/AnimatedContent';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, View } from 'react-native';

import { HelpAndFeedbackCard } from '@/components/cards/HelpAndFeedbackCard';
import { LegalLinksCard } from '@/components/cards/LegalLinksCard';
import { WhatsNewCard } from '@/components/cards/WhatsNewCard';
import { AIBehaviorSettingsModal } from '@/components/modals/AIBehaviorSettingsModal';
import { AISettingsModal } from '@/components/modals/AISettingsModal';
import { BasicSettingsModal } from '@/components/modals/BasicSettingsModal';
import { CloudSettingsModal } from '@/components/modals/CloudSettingsModal';
import { CycleSettingsModal } from '@/components/modals/CycleSettingsModal';
import { DataSettingsModal } from '@/components/modals/DataSettingsModal';
import { HealthSettingsModal } from '@/components/modals/HealthSettingsModal';
import { NotificationsSettingsModal } from '@/components/modals/NotificationsSettingsModal';
import { NutritionSettingsModal } from '@/components/modals/NutritionSettingsModal';
import { PrivacySettingsModal } from '@/components/modals/PrivacySettingsModal';
import { VisualSettingsModal } from '@/components/modals/VisualSettingsModal';
import { VoiceSettingsModal } from '@/components/modals/VoiceSettingsModal';
import { WorkoutSettingsModal } from '@/components/modals/WorkoutSettingsModal';
import { ScreenLayout } from '@/components/ScreenLayout';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { COMEBACK_ROUTE } from '@/constants/comebackRoute';
import { DEVICES_ROUTE } from '@/constants/devicesRoute';
import {
  SETTINGS_MENU,
  SETTINGS_SCREENS,
  type SettingsMenuScreen,
  type SettingsRouteId,
  type SettingsScreenId,
  type SettingsSheetId,
} from '@/constants/settingsMenu';
import { YEAR_IN_REVIEW_ROUTE } from '@/constants/yearInReviewRoute';
import { useCloudSummary } from '@/hooks/useCloudSummary';
import { useSavedDevices } from '@/hooks/useSavedDevices';
import { useTheme } from '@/hooks/useTheme';
import { isCloudAvailable } from '@/services/cloud/cloudAvailability';
import { areSensorsSupportedHere } from '@/services/devices/transport';
import { isAppLockSupported } from '@/utils/appLock';
import { yearReviewSeason } from '@/utils/yearInReview/season';

const SHEETS: Record<SettingsSheetId, ComponentType<{ visible: boolean; onClose: () => void }>> = {
  'units-and-language': BasicSettingsModal,
  'appearance-and-home': VisualSettingsModal,
  notifications: NotificationsSettingsModal,
  'privacy-and-app-lock': PrivacySettingsModal,
  'workout-settings': WorkoutSettingsModal,
  'food-and-nutrition': NutritionSettingsModal,
  'health-sync': HealthSettingsModal,
  'cycle-settings': CycleSettingsModal,
  'ai-providers': AISettingsModal,
  'ai-behavior': AIBehaviorSettingsModal,
  voice: VoiceSettingsModal,
  'musclog-cloud': CloudSettingsModal,
  'backups-and-data': DataSettingsModal,
};

const ROUTES: Record<SettingsRouteId, () => Href> = {
  devices: () => DEVICES_ROUTE,
  'comeback-plan': () => COMEBACK_ROUTE,
  'your-year': () => `${YEAR_IN_REVIEW_ROUTE}?year=${yearReviewSeason(new Date()).year}`,
};

export default function SettingsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { openAi } = useLocalSearchParams<{ openAi?: string }>();
  const { devices: savedSensors } = useSavedDevices();
  const cloudSummary = useCloudSummary();
  const [openSheet, setOpenSheet] = useKeyedState<SettingsSheetId | null>(
    (previous) => (openAi ? 'ai-providers' : (previous?.value ?? null)),
    [openAi]
  );
  const closeSheet = () => {
    setOpenSheet(null);
    if (openAi) {
      router.setParams({ openAi: undefined });
    }
  };

  const available: Partial<Record<SettingsScreenId, boolean>> = {
    devices: areSensorsSupportedHere(),
    'health-sync': Platform.OS !== 'web',
    'musclog-cloud': isCloudAvailable(),
  };

  const copy: Partial<Record<SettingsScreenId, { title?: string; subtitle?: string }>> = {
    'privacy-and-app-lock': isAppLockSupported
      ? {}
      : {
          title: t('settings.privacySettings.titleWeb'),
          subtitle: t('settings.privacySettings.crashReports'),
        },
    devices: savedSensors.length > 0 ? { subtitle: t('devices.settingsRow.sensorAdded') } : {},
    'health-sync':
      Platform.OS === 'ios' ? { title: t('settings.basicSettings.healthSync.appIos') } : {},
    'musclog-cloud': { subtitle: cloudSummary },
  };

  const open = (screen: SettingsMenuScreen) => {
    if (screen.opens === 'sheet') {
      setOpenSheet(screen.id);
    } else {
      router.push(ROUTES[screen.id]());
    }
  };

  const row = (screen: SettingsMenuScreen) =>
    (available[screen.id] ?? true) ? (
      <SettingsCard
        key={screen.id}
        icon={
          <MaterialIcons
            name={screen.icon}
            size={theme.iconSize.md}
            color={theme.colors.text.secondary}
          />
        }
        title={copy[screen.id]?.title ?? t(screen.titleKey)}
        subtitle={copy[screen.id]?.subtitle ?? t(screen.subtitleKey)}
        onPress={() => open(screen)}
      />
    ) : null;

  return (
    <ScreenLayout>
      <ScreenHeader title={t('settings.title')} />
      <ScrollView
        style={{
          flex: 1,
          marginHorizontal: theme.spacing.padding.base,
        }}
        contentContainerStyle={{ paddingBottom: theme.size['8'] }}
        showsVerticalScrollIndicator={false}
      >
        <AnimatedContent>
          <View style={{ height: theme.size['6'] }} />
          <View style={{ gap: theme.spacing.gap.xl }}>
            {SETTINGS_MENU.map((group) => (
              <ListGroup key={group.id} title={t(group.titleKey)}>
                {group.screens.map(row)}
              </ListGroup>
            ))}

            <ListGroup title={t('settings.groups.about')}>
              <HelpAndFeedbackCard />
              <WhatsNewCard />
            </ListGroup>

            <LegalLinksCard />
          </View>
          <View style={{ height: theme.size['8'] }} />
        </AnimatedContent>
      </ScrollView>

      {SETTINGS_SCREENS.map((screen) => {
        if (screen.opens !== 'sheet') {
          return null;
        }

        const Sheet = SHEETS[screen.id];

        return <Sheet key={screen.id} visible={openSheet === screen.id} onClose={closeSheet} />;
      })}
    </ScreenLayout>
  );
}
