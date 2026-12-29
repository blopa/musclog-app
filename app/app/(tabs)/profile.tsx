import { useIsFocused, useRouter } from 'expo-router';
import {
  Activity,
  Bot,
  BrainCircuit,
  CheckCircle,
  Dumbbell,
  Heart,
  List,
  Ruler,
  Settings,
  TrendingDown,
  TrendingUp,
  User,
} from 'lucide-react-native';
import { AnimatedContent } from 'platework/src/components/AnimatedContent';
import { GenericCard } from 'platework/src/components/GenericCard';
import { IconButton } from 'platework/src/components/IconButton';
import { ListGroup } from 'platework/src/components/ListGroup';
import { ProgressIndicator } from 'platework/src/components/ProgressIndicator';
import { StatCard, StatCardSkeleton } from 'platework/src/components/StatCard';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { Sticker } from 'platework/src/skin/Sticker';
import { listCardTone } from 'platework/src/theme/skin';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { type PersonalInfo } from '@/components/EditPersonalInfoBody';
import { ManagementItem } from '@/components/ManagementItem';
import AddUserMetricEntryModal from '@/components/modals/AddUserMetricEntryModal';
import BodyMetricsHistoryModal from '@/components/modals/BodyMetricsHistoryModal';
import {
  EditFitnessDetailsModal,
  type FitnessDetails,
} from '@/components/modals/EditFitnessDetailsModal';
import { EditPersonalInfoModal } from '@/components/modals/EditPersonalInfoModal';
import { FinishSetupCard } from '@/components/profile/FinishSetupCard';
import { ProfileIdentityHeader } from '@/components/profile/ProfileIdentityHeader';
import { RestGameHighscoreCard } from '@/components/profile/RestGameHighscoreCard';
import { WeightOutlookInfo } from '@/components/progress/WeightOutlookInfo';
import { ScreenLayout } from '@/components/ScreenLayout';
import ShowMoreButton from '@/components/ShowMoreButton';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { useAppLock } from '@/context/AppLockContext';
import { type Gender } from '@/database/models';
import { UserService } from '@/database/services/UserService';
import { useDisplayName } from '@/hooks/useDisplayName';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { useNeedsSetup } from '@/hooks/useNeedsSetup';
import { useSettings } from '@/hooks/useSettings';
import { useSupporterRecord } from '@/hooks/useSupporter';
import { useSyncTracking } from '@/hooks/useSyncTracking';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import { useUserMetrics } from '@/hooks/useUserMetrics';
import { useWeightPrediction } from '@/hooks/useWeightPrediction';
import { asBirthday } from '@/utils/ageGate';
import { calculateBMIWithStatus } from '@/utils/bmiHelper';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { resolveTrackingToggle } from '@/utils/cycle/trackingToggle';
import { persistFitnessDetails } from '@/utils/fitnessProfilePersistence';
import { handleError } from '@/utils/handleError';
import { aiSetupRoute } from '@/utils/onboardingRoutes';
import { kgToDisplay } from '@/utils/unitConversion';

const getGenderKey = (gender: string): string => {
  switch (gender) {
    case 'male':
      return 'profile.gender.male';
    case 'female':
      return 'profile.gender.female';
    default:
      return 'profile.gender.other';
  }
};

const getTrendIcon = (isGainPhase: boolean, isLosePhase: boolean) => {
  if (isLosePhase) {
    return TrendingDown;
  }

  return TrendingUp;
};

const getWeightTrendColor = (
  isGainPhase: boolean,
  isLosePhase: boolean,
  theme: ReturnType<typeof useTheme>
) => {
  if (isGainPhase) {
    return theme.colors.status.success;
  }

  if (isLosePhase) {
    return theme.colors.status.warning;
  }

  return theme.colors.accent.primary;
};

const getBodyFatTrendColor = (
  isGainPhase: boolean,
  isLosePhase: boolean,
  theme: ReturnType<typeof useTheme>
) => {
  if (isGainPhase) {
    return theme.colors.status.warning;
  }

  if (isLosePhase) {
    return theme.colors.status.success;
  }

  return theme.colors.status.warning;
};

const METRICS_MODALS = {
  history: BodyMetricsHistoryModal,
  weighIn: AddUserMetricEntryModal,
};

export default function ProfileScreen() {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const router = useRouter();
  const { isLocked } = useAppLock();
  const progressLocked = isLocked('progress');
  const {
    isActive: isCycleActive,
    pausedCycle,
    deactivateTracking,
    resumeTracking,
  } = useMenstrualCycle();
  const { units, weightUnit, heightUnit, showWeightPrediction } = useSettings();
  const isSupporter = useSupporterRecord()?.owned === true;
  const { formatDecimal, formatInteger } = useFormatAppNumber();

  const { user: dbUser, isLoading: isLoadingUser } = useUser();
  const { metrics, isLoading: isLoadingMetrics } = useUserMetrics();
  const { isSyncing, syncInBackground } = useSyncTracking();
  const { needsSetup, finishSetup } = useNeedsSetup();
  const displayName = useDisplayName(dbUser?.fullName);
  const weightPrediction = useWeightPrediction();
  const [metricsSheet, setMetricsSheet] = useState<keyof typeof METRICS_MODALS | null>(null);
  const ActiveMetricsModal = metricsSheet ? METRICS_MODALS[metricsSheet] : null;
  const [isEditPersonalVisible, setIsEditPersonalVisible] = useState(false);
  const [isEditFitnessVisible, setIsEditFitnessVisible] = useState(false);

  const managementItems = useMemo(() => {
    const items = [
      {
        id: 'personal',
        titleKey: 'profile.managementItems.editPersonal',
        descriptionKey: 'profile.managementItems.editPersonalDesc',
        icon: User,
        needsProfile: true,
      },
      {
        id: 'fitness',
        titleKey: 'profile.managementItems.editFitness',
        descriptionKey: 'profile.managementItems.editFitnessDesc',
        icon: Dumbbell,
        needsProfile: true,
      },
      {
        id: 'ai',
        titleKey: 'profile.managementItems.aiUpdate',
        descriptionKey: 'profile.managementItems.aiUpdateDesc',
        icon: Bot,
        needsProfile: true,
      },
      {
        id: 'preferences',
        titleKey: 'profile.managementItems.appPreferences',
        descriptionKey: 'profile.managementItems.appPreferencesDesc',
        icon: List,
        needsProfile: false,
      },
    ];

    return items.filter((item) => !needsSetup || !item.needsProfile);
  }, [needsSetup]);

  const isCramped = useIsCramped();
  const isFocused = useIsFocused();
  const [hasBeenFocused] = useKeyedState<boolean>(
    (previous) => isFocused || (previous?.value ?? false),
    [isFocused]
  );

  useEffect(() => {
    if (hasBeenFocused) {
      void syncInBackground();
    }
  }, [hasBeenFocused, syncInBackground]);

  const stats: {
    id: string;
    titleKey: string;
    value: string;
    unit?: string;
    change?: string;
    changeType?: 'positive' | 'negative' | 'warning';
    status?: string;
    statusColor?: string;
    icon:
      | typeof TrendingUp
      | typeof TrendingDown
      | typeof CheckCircle
      | typeof User
      | typeof Activity
      | typeof Heart
      | typeof Ruler;
    iconColor: string;
    action?: { label: string; onPress: () => void };
  }[] = [];

  if (!progressLocked && metrics?.weight !== undefined) {
    const weightGoal = dbUser?.weightGoal ?? 'maintain';
    const isGainPhase = weightGoal === 'gain';
    const isLosePhase = weightGoal === 'lose';

    stats.push({
      id: 'weight',
      titleKey: 'profile.stats.weight',
      value: formatDecimal(metrics.weight, 1),
      unit: weightUnit,
      icon: getTrendIcon(isGainPhase, isLosePhase),
      iconColor: getWeightTrendColor(isGainPhase, isLosePhase, theme),
      action: { label: t('profile.logWeight'), onPress: () => setMetricsSheet('weighIn') },
    });
  }

  if (!progressLocked && metrics?.height !== undefined) {
    stats.push({
      id: 'height',
      titleKey: 'profile.stats.height',
      value: formatInteger(Math.round(metrics.height)),
      unit: heightUnit,
      status: 'Verified',
      icon: Ruler,
      iconColor: theme.colors.text.secondary,
    });
  }

  if (!progressLocked && metrics?.bodyFat !== undefined) {
    const weightGoal = dbUser?.weightGoal ?? 'maintain';
    const isGainPhase = weightGoal === 'gain';
    const isLosePhase = weightGoal === 'lose';

    stats.push({
      id: 'bodyFat',
      titleKey: 'profile.stats.bodyFat',
      value: formatDecimal(metrics.bodyFat, 1),
      unit: '%',
      icon: getTrendIcon(isGainPhase, isLosePhase),
      iconColor: getBodyFatTrendColor(isGainPhase, isLosePhase, theme),
    });
  }

  if (!progressLocked && metrics?.weight !== undefined && metrics?.height !== undefined) {
    const bmiResult = calculateBMIWithStatus(
      metrics.weight,
      metrics.height,
      weightUnit,
      heightUnit
    );
    const calculatedBMI = bmiResult.bmi;
    const bmiStatusKey = bmiResult.statusKey;
    stats.push({
      id: 'bmi',
      titleKey: 'profile.stats.bmi',
      value: formatDecimal(calculatedBMI, 1),
      status: t(bmiStatusKey),
      statusColor: theme.colors.status.info,
      icon: Activity,
      iconColor: theme.colors.status.info,
    });
  }

  if (dbUser && asBirthday(dbUser.dateOfBirth) !== null) {
    stats.push({
      id: 'age',
      titleKey: 'profile.stats.age',
      value: dbUser.getAge().toString(),
      icon: Heart,
      iconColor: theme.colors.text.secondary,
    });
  }

  if (dbUser) {
    const genderKey = getGenderKey(dbUser.gender);

    stats.push({
      id: 'gender',
      titleKey: 'profile.stats.gender',
      value: t(genderKey),
      icon: User,
      iconColor: theme.colors.text.secondary,
    });
  }

  const statColumns = isCramped || stats.length === 2 || stats.length === 4 ? 2 : 3;

  const getStatUnit = (stat: (typeof stats)[0]) => {
    if (stat.id === 'weight') {
      return weightUnit;
    }

    if (stat.id === 'height') {
      return heightUnit;
    }

    return stat.unit;
  };

  const handleSavePersonalInfo = async (data: PersonalInfo) => {
    try {
      await UserService.updateUserProfile({
        fullName: data.fullName,
        email: data.email,
        gender: data.gender as Gender,
        handedness: data.handedness ?? 'right',
        avatarIcon: data.avatarIcon || null,
        avatarColor: data.avatarColor || null,
      });

      if (!isLocked('cycle')) {
        const trackingAction = resolveTrackingToggle({
          requested: data.trackCycle,
          isActive: isCycleActive,
          hasPausedCycle: pausedCycle != null,
        });
        if (trackingAction === 'pause') {
          await deactivateTracking();
        } else if (trackingAction === 'resume') {
          await resumeTracking();
        } else if (trackingAction === 'setup') {
          router.navigate({
            pathname: '/app/onboarding/cycle-setup',
            params: { nextRoute: encodeURIComponent('/app/profile') },
          } as never);
        }
      }
    } catch (err) {
      handleError(err, 'profile.handleSavePersonalInfo', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  const handleSaveFitnessDetails = async (data: FitnessDetails) => {
    try {
      await persistFitnessDetails(data);
    } catch (err) {
      handleError(err, 'profile.handleSaveFitnessDetails', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    }
  };

  return (
    <ScreenLayout>
      <ScreenHeader
        title={t('profile.header.title')}
        destination="profile"
        actions={
          <IconButton
            icon={Settings}
            variant="header"
            accessibilityLabel={t('settings.title')}
            onPress={() => router.navigate('/app/settings')}
          />
        }
      />
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {isSyncing ? (
          <View className="px-4 pt-6">
            <ProgressIndicator message={t('profile.syncing.healthKit')} />
          </View>
        ) : null}

        <ProfileIdentityHeader
          user={dbUser}
          isLoading={isLoadingUser}
          needsSetup={needsSetup}
          displayName={displayName}
          isSupporter={isSupporter}
          onEdit={() => setIsEditPersonalVisible(true)}
        />

        {needsSetup ? <FinishSetupCard onPress={finishSetup} /> : null}

        <View className="mb-6 px-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-1">
              <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
                {t('profile.currentStats')}
              </Text>
              {progressLocked ? null : <WeightOutlookInfo />}
            </View>
            {!progressLocked ? (
              <ShowMoreButton
                onPress={() => setMetricsSheet('history')}
                label={t('profile.history')}
              />
            ) : null}
          </View>
          <View className="-mx-1 flex-row flex-wrap">
            {isLoadingMetrics || isLoadingUser ? (
              [1, 2, 3, 4, 5, 6].map((i) => (
                <View key={i} className="mb-2 w-1/3 px-1">
                  <StatCardSkeleton />
                </View>
              ))
            ) : (
              <AnimatedContent
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  width: '100%',
                }}
              >
                {stats.length === 0 ? (
                  <Text className="w-full px-1 pt-2 text-sm text-text-secondary">
                    {t('bodyMetrics.manageMetricData.noEntries')}
                  </Text>
                ) : null}
                {stats.map((stat, index) => (
                  <View
                    key={stat.id}
                    className="mb-2 grow px-1"
                    style={{ flexBasis: `${100 / statColumns}%` }}
                  >
                    <StatCard
                      title={t(stat.titleKey)}
                      value={stat.value}
                      unit={getStatUnit(stat)}
                      change={stat.change}
                      changeType={stat.changeType}
                      icon={stat.icon}
                      iconColor={stat.iconColor}
                      action={stat.action}
                      tone={listCardTone(index)}
                    />
                  </View>
                ))}
              </AnimatedContent>
            )}
          </View>
        </View>

        {!progressLocked &&
        showWeightPrediction &&
        weightPrediction.shouldShow &&
        weightPrediction.predictedWeightKg !== null ? (
          <View className="mb-6 px-4">
            <GenericCard variant="raised">
              <View className="flex-row items-center gap-3 p-4">
                <Sticker
                  size={40}
                  tone="lilac"
                  tilt={-4}
                  flatClassName="h-10 w-10 items-center justify-center rounded-full"
                  flatStyle={{ backgroundColor: theme.colors.tint.brandBright10 }}
                  flatInk={theme.colors.status.info}
                >
                  {(ink) => <BrainCircuit size={theme.iconSize.md} color={ink} />}
                </Sticker>
                <View className="flex-1">
                  <Text className="text-sm text-text-secondary">
                    {t('profile.weightPrediction.title')}
                  </Text>
                  <View className="flex-row items-baseline gap-1">
                    <Text className="text-lg font-semibold text-text-primary">
                      {formatDecimal(kgToDisplay(weightPrediction.predictedWeightKg, units), 1)}
                    </Text>
                    <Text className="text-base text-text-secondary">{weightUnit}</Text>
                  </View>
                  <Text className="mt-0.5 text-xs text-text-secondary">
                    {t('profile.weightPrediction.subtitle')}
                  </Text>
                </View>
              </View>
            </GenericCard>
          </View>
        ) : null}

        <RestGameHighscoreCard />

        <View className="mb-6 px-4">
          <Text className="mb-2 text-lg font-semibold text-text-primary" style={displayFont}>
            {t('profile.management')}
          </Text>
          <ListGroup>
            {managementItems.map((item) => (
              <ManagementItem
                key={item.id}
                title={t(item.titleKey)}
                description={t(item.descriptionKey)}
                icon={item.icon}
                onPress={() => {
                  if (item.id === 'personal') {
                    setIsEditPersonalVisible(true);
                  } else if (item.id === 'fitness') {
                    setIsEditFitnessVisible(true);
                  } else if (item.id === 'ai') {
                    router.navigate(aiSetupRoute('setup', 'profile') as never);
                  } else if (item.id === 'preferences') {
                    router.navigate('/app/settings');
                  }
                }}
              />
            ))}
          </ListGroup>
        </View>

        <View className="h-24" />
      </ScrollView>

      {!progressLocked && ActiveMetricsModal ? (
        <ActiveMetricsModal visible={true} onClose={() => setMetricsSheet(null)} />
      ) : null}

      <EditPersonalInfoModal
        visible={isEditPersonalVisible}
        onClose={() => setIsEditPersonalVisible(false)}
        onSave={handleSavePersonalInfo}
        hideDob
        initialData={
          dbUser
            ? {
                fullName: dbUser.fullName,
                email: dbUser.email || '',
                dob: '',
                gender: dbUser.gender,
                handedness: dbUser.handedness,
                avatarIcon: dbUser.avatarIcon,
                avatarColor: dbUser.avatarColor,
                trackCycle: isCycleActive,
              }
            : undefined
        }
      />

      <EditFitnessDetailsModal
        visible={isEditFitnessVisible}
        onClose={() => setIsEditFitnessVisible(false)}
        onSave={handleSaveFitnessDetails}
        initialData={
          dbUser
            ? {
                dob:
                  asBirthday(dbUser.dateOfBirth) !== null
                    ? formatLocalCalendarDayIso(new Date(dbUser.dateOfBirth as number))
                    : '',
                gender: dbUser.gender,
                units,
                weight: metrics?.weight?.toString() || '',
                height: metrics?.height?.toString() || '',
                fatPercentage: metrics?.bodyFat,
                weightGoal: dbUser.weightGoal ?? 'maintain',
                fitnessGoal: dbUser.fitnessGoal,
                activityLevel: dbUser.activityLevel,
                experience: dbUser.liftingExperience,
              }
            : undefined
        }
      />
    </ScreenLayout>
  );
}
