import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AnimatedContent } from 'platework/src/components/AnimatedContent';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { type ComponentProps, useState } from 'react';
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
import { YEAR_IN_REVIEW_ROUTE } from '@/constants/yearInReviewRoute';
import { useCloudSummary } from '@/hooks/useCloudSummary';
import { useSavedDevices } from '@/hooks/useSavedDevices';
import { useTheme } from '@/hooks/useTheme';
import { isCloudAvailable } from '@/services/cloud/cloudAvailability';
import { areSensorsSupportedHere } from '@/services/devices/transport';
import { isAppLockSupported } from '@/utils/appLock';
import { yearReviewSeason } from '@/utils/yearInReview/season';

type MaterialIconName = ComponentProps<typeof MaterialIcons>['name'];

export default function SettingsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { openAi } = useLocalSearchParams<{ openAi?: string }>();
  const { devices: savedSensors } = useSavedDevices();
  const [isAISettingsVisible, setAISettingsVisible] = useKeyedState<boolean>(
    (previous) => Boolean(openAi) || (previous?.value ?? false),
    [openAi]
  );
  const closeAISettings = () => {
    setAISettingsVisible(false);
    if (openAi) {
      router.setParams({ openAi: undefined });
    }
  };

  const [isAIBehaviorVisible, setAIBehaviorVisible] = useState(false);
  const [isCycleSettingsVisible, setCycleSettingsVisible] = useState(false);
  const [isBasicSettingsVisible, setBasicSettingsVisible] = useState(false);
  const [isDataSettingsVisible, setDataSettingsVisible] = useState(false);
  const [isNutritionSettingsVisible, setNutritionSettingsVisible] = useState(false);
  const [isHealthSettingsVisible, setHealthSettingsVisible] = useState(false);
  const [isVisualSettingsVisible, setVisualSettingsVisible] = useState(false);
  const [isNotificationsSettingsVisible, setNotificationsSettingsVisible] = useState(false);
  const [isPrivacySettingsVisible, setPrivacySettingsVisible] = useState(false);
  const [isWorkoutSettingsVisible, setWorkoutSettingsVisible] = useState(false);
  const [isCloudVisible, setCloudVisible] = useState(false);
  const cloudSummary = useCloudSummary();
  const [isVoiceSettingsVisible, setVoiceSettingsVisible] = useState(false);

  const row = (icon: MaterialIconName, title: string, subtitle: string, onPress: () => void) => (
    <SettingsCard
      key={title}
      icon={
        <MaterialIcons name={icon} size={theme.iconSize.md} color={theme.colors.text.secondary} />
      }
      title={title}
      subtitle={subtitle}
      onPress={onPress}
    />
  );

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
            <ListGroup title={t('settings.groups.general')}>
              {row(
                'language',
                t('settings.basicSettings.title'),
                t('settings.basicSettings.subtitle'),
                () => setBasicSettingsVisible(true)
              )}
              {row(
                'palette',
                t('settings.visualSettings.title'),
                t('settings.visualSettings.subtitle'),
                () => setVisualSettingsVisible(true)
              )}
              {row(
                'notifications',
                t('settings.notificationsSettings.title'),
                t('settings.notificationsSettings.subtitle'),
                () => setNotificationsSettingsVisible(true)
              )}
              {isAppLockSupported
                ? row(
                    'lock',
                    t('settings.privacySettings.title'),
                    t('settings.privacySettings.subtitle'),
                    () => setPrivacySettingsVisible(true)
                  )
                : row(
                    'lock',
                    t('settings.privacySettings.titleWeb'),
                    t('settings.privacySettings.crashReports'),
                    () => setPrivacySettingsVisible(true)
                  )}
            </ListGroup>

            <ListGroup title={t('settings.groups.training')}>
              {row(
                'fitness-center',
                t('settings.workoutSettings.title'),
                t('settings.workoutSettings.subtitle'),
                () => setWorkoutSettingsVisible(true)
              )}
              {areSensorsSupportedHere()
                ? row(
                    'bluetooth',
                    t('devices.title'),
                    savedSensors.length > 0
                      ? t('devices.settingsRow.sensorAdded')
                      : t('devices.settingsRow.addSensor'),
                    () => router.push(DEVICES_ROUTE)
                  )
                : null}
              {row(
                'trending-up',
                t('comeback.settings.title'),
                t('comeback.settings.subtitle'),
                () => router.push(COMEBACK_ROUTE)
              )}
              {row(
                'insights',
                t('yearInReview.settingsRow.title'),
                t('yearInReview.settingsRow.subtitle'),
                () =>
                  router.push(`${YEAR_IN_REVIEW_ROUTE}?year=${yearReviewSeason(new Date()).year}`)
              )}
            </ListGroup>

            <ListGroup title={t('settings.groups.nutritionHealth')}>
              {row(
                'restaurant',
                t('settings.nutritionSettings.title'),
                t('settings.nutritionSettings.subtitle'),
                () => setNutritionSettingsVisible(true)
              )}
              {Platform.OS !== 'web'
                ? row(
                    'favorite',
                    Platform.OS === 'ios'
                      ? t('settings.basicSettings.healthSync.appIos')
                      : t('settings.basicSettings.healthSync.appAndroid'),
                    t('settings.basicSettings.healthDataSubtitle'),
                    () => setHealthSettingsVisible(true)
                  )
                : null}
              {row('calendar-month', t('cycle.settings.title'), t('cycle.settings.subtitle'), () =>
                setCycleSettingsVisible(true)
              )}
            </ListGroup>

            <ListGroup title={t('settings.groups.ai')}>
              {row(
                'smart-toy',
                t('settings.aiSettings.title'),
                t('settings.aiSettings.subtitle'),
                () => setAISettingsVisible(true)
              )}
              {row(
                'psychology',
                t('settings.aiBehavior.title'),
                t('settings.aiBehavior.subtitle'),
                () => setAIBehaviorVisible(true)
              )}
              {row(
                'mic',
                t('speechRecognition.settings.title'),
                t('speechRecognition.settings.subtitle'),
                () => setVoiceSettingsVisible(true)
              )}
            </ListGroup>

            <ListGroup title={t('settings.groups.data')}>
              {isCloudAvailable()
                ? row('cloud-queue', t('cloud.title'), cloudSummary, () => setCloudVisible(true))
                : null}
              {row(
                'sd-storage',
                t('settings.advancedSettings.title'),
                t('settings.advancedSettings.subtitle'),
                () => setDataSettingsVisible(true)
              )}
            </ListGroup>

            <ListGroup title={t('settings.groups.about')}>
              <HelpAndFeedbackCard />
              <WhatsNewCard />
            </ListGroup>

            <LegalLinksCard />
          </View>
          <View style={{ height: theme.size['8'] }} />
        </AnimatedContent>
      </ScrollView>

      <AISettingsModal visible={isAISettingsVisible} onClose={closeAISettings} />
      <AIBehaviorSettingsModal
        visible={isAIBehaviorVisible}
        onClose={() => setAIBehaviorVisible(false)}
      />
      <VoiceSettingsModal
        visible={isVoiceSettingsVisible}
        onClose={() => setVoiceSettingsVisible(false)}
      />
      <BasicSettingsModal
        visible={isBasicSettingsVisible}
        onClose={() => setBasicSettingsVisible(false)}
      />
      <CloudSettingsModal visible={isCloudVisible} onClose={() => setCloudVisible(false)} />
      <DataSettingsModal
        visible={isDataSettingsVisible}
        onClose={() => setDataSettingsVisible(false)}
      />
      <NutritionSettingsModal
        visible={isNutritionSettingsVisible}
        onClose={() => setNutritionSettingsVisible(false)}
      />
      <HealthSettingsModal
        visible={isHealthSettingsVisible}
        onClose={() => setHealthSettingsVisible(false)}
      />
      <VisualSettingsModal
        visible={isVisualSettingsVisible}
        onClose={() => setVisualSettingsVisible(false)}
      />
      <WorkoutSettingsModal
        visible={isWorkoutSettingsVisible}
        onClose={() => setWorkoutSettingsVisible(false)}
      />
      <CycleSettingsModal
        visible={isCycleSettingsVisible}
        onClose={() => setCycleSettingsVisible(false)}
      />
      <PrivacySettingsModal
        visible={isPrivacySettingsVisible}
        onClose={() => setPrivacySettingsVisible(false)}
      />
      <NotificationsSettingsModal
        visible={isNotificationsSettingsVisible}
        onClose={() => setNotificationsSettingsVisible(false)}
      />
    </ScreenLayout>
  );
}
