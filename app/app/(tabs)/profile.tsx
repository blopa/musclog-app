import { useRouter } from 'expo-router';
import {
  Activity,
  Bot,
  BrainCircuit,
  CheckCircle,
  Dumbbell,
  Edit,
  Heart,
  List,
  Ruler,
  Settings,
  TrendingDown,
  TrendingUp,
  User,
} from 'lucide-react-native';
import { createElement, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { StatCard } from '@/components/cards/StatCard';
import { type PersonalInfo } from '@/components/EditPersonalInfoBody';
import { ManagementItem } from '@/components/ManagementItem';
import { MasterLayout } from '@/components/MasterLayout';
import AddUserMetricEntryModal from '@/components/modals/AddUserMetricEntryModal';
import BodyMetricsHistoryModal from '@/components/modals/BodyMetricsHistoryModal';
import {
  EditFitnessDetailsModal,
  type FitnessDetails,
} from '@/components/modals/EditFitnessDetailsModal';
import { EditPersonalInfoModal } from '@/components/modals/EditPersonalInfoModal';
import { RestGameHighscoreCard } from '@/components/profile/RestGameHighscoreCard';
import ShowMoreButton from '@/components/ShowMoreButton';
import { SkinPressable, useSkinInk } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import { SupporterBadge } from '@/components/supporter/SupporterBadge';
import { AnimatedContent } from '@/components/theme/AnimatedContent';
import { Button } from '@/components/theme/Button';
import { IconButton } from '@/components/theme/IconButton';
import { ListGroup } from '@/components/theme/ListGroup';
import { ProgressIndicator } from '@/components/theme/ProgressIndicator';
import { ScreenHeader } from '@/components/theme/ScreenHeader';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { type Gender } from '@/database/models';
import { UserService } from '@/database/services/UserService';
import { useDisplayFont } from '@/hooks/useDisplayFont';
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
import { getAvatarStickerTone } from '@/utils/avatarColorUtils';
import { getAvatarDisplayProps } from '@/utils/avatarUtils';
import { calculateBMIWithStatus } from '@/utils/bmiHelper';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { resolveTrackingToggle } from '@/utils/cycle/trackingToggle';
import { persistFitnessDetails } from '@/utils/fitnessProfilePersistence';
import { handleError } from '@/utils/handleError';
import { aiSetupRoute } from '@/utils/onboardingRoutes';
import { isPlated, listCardTone } from '@/utils/skin';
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
  const primaryInk = useSkinInk('primary', theme.colors.text.onAccent);
  const { t } = useTranslation();
  const router = useRouter();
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
      },
      {
        id: 'fitness',
        titleKey: 'profile.managementItems.editFitness',
        descriptionKey: 'profile.managementItems.editFitnessDesc',
        icon: Dumbbell,
      },
      {
        id: 'ai',
        titleKey: 'profile.managementItems.aiUpdate',
        descriptionKey: 'profile.managementItems.aiUpdateDesc',
        icon: Bot,
      },
      {
        id: 'preferences',
        titleKey: 'profile.managementItems.appPreferences',
        descriptionKey: 'profile.managementItems.appPreferencesDesc',
        icon: List,
      },
    ];

    return needsSetup ? items.filter((item) => item.id === 'preferences') : items;
  }, [needsSetup]);

  useEffect(() => {
    void syncInBackground();
  }, [syncInBackground]);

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

  if (metrics?.weight !== undefined) {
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

  if (metrics?.height !== undefined) {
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

  if (metrics?.bodyFat !== undefined) {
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

  if (metrics?.weight !== undefined && metrics?.height !== undefined) {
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
    <MasterLayout>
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

        <View className="mb-6 mt-5 items-center">
          {isLoadingUser ? (
            <View className="items-center gap-3">
              <SkeletonLoader width={96} height={96} borderRadius={48} />
              <SkeletonLoader width={200} height={28} borderRadius={8} />
            </View>
          ) : (
            <AnimatedContent style={{ alignItems: 'center' }}>
              <>
                <View className="relative mb-3">
                  {isPlated(theme.skin) ? (
                    <Sticker size={96} tone={getAvatarStickerTone(dbUser?.avatarColor)} tilt={-4}>
                      {(ink) => {
                        if (dbUser?.avatarIcon) {
                          return createElement(
                            getAvatarDisplayProps(theme, dbUser.avatarIcon, dbUser.avatarColor)
                              .IconComponent,
                            { size: 40, color: ink }
                          );
                        }

                        return needsSetup ? <User size={40} color={ink} /> : null;
                      }}
                    </Sticker>
                  ) : (
                    <View
                      className="h-24 w-24 overflow-hidden rounded-full border-2"
                      style={{
                        borderColor: dbUser
                          ? getAvatarDisplayProps(theme, dbUser.avatarIcon, dbUser.avatarColor)
                              .color
                          : theme.colors.accent.primary,
                        backgroundColor: dbUser
                          ? getAvatarDisplayProps(theme, dbUser.avatarIcon, dbUser.avatarColor)
                              .backgroundColor
                          : theme.colors.accent.primary20,
                      }}
                    >
                      {dbUser?.avatarIcon ? (
                        <View className="h-full w-full items-center justify-center rounded-full">
                          {createElement(
                            getAvatarDisplayProps(theme, dbUser.avatarIcon, dbUser.avatarColor)
                              .IconComponent,
                            {
                              size: 32,
                              color: getAvatarDisplayProps(
                                theme,
                                dbUser.avatarIcon,
                                dbUser.avatarColor
                              ).color,
                            }
                          )}
                        </View>
                      ) : null}
                      {needsSetup ? (
                        <View className="h-full w-full items-center justify-center">
                          <User size={32} color={theme.colors.accent.primary} />
                        </View>
                      ) : null}
                    </View>
                  )}
                  {needsSetup ? null : (
                    <SkinPressable
                      tone="primary"
                      accessibilityRole="button"
                      accessibilityLabel={t('common.a11y.editProfile')}
                      className="absolute -bottom-1 -right-1 h-9 w-9 items-center justify-center rounded-full border-2 border-bg-primary"
                      style={{ backgroundColor: theme.colors.accent.primary }}
                      onPress={() => setIsEditPersonalVisible(true)}
                    >
                      <Edit size={theme.iconSize.sm} color={primaryInk} />
                    </SkinPressable>
                  )}
                </View>
                <View className="mb-1 flex-row flex-wrap items-center justify-center gap-2 px-4">
                  <Text
                    className="shrink px-1 text-center text-xl font-semibold text-text-primary"
                    style={displayFont}
                  >
                    {displayName}
                  </Text>
                  {isSupporter ? <SupporterBadge /> : null}
                </View>
                {dbUser?.fitnessGoal ? (
                  <Text className="text-center text-sm text-text-secondary">
                    {t('profile.goal')}:{' '}
                    {t(
                      `editFitnessDetails.fitnessGoalLabels.${dbUser.fitnessGoal === 'weight_loss' ? 'weightLoss' : dbUser.fitnessGoal}`
                    )}
                  </Text>
                ) : null}
              </>
            </AnimatedContent>
          )}
        </View>

        {needsSetup ? (
          <View className="mb-6 px-4">
            <GenericCard variant="raised">
              <View className="gap-3 p-4">
                <View className="gap-1">
                  <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
                    {t('profile.finishSetup.title')}
                  </Text>
                  <Text className="text-sm text-text-secondary">
                    {t('profile.finishSetup.body')}
                  </Text>
                </View>
                <Button
                  label={t('common.finishSetup')}
                  variant="accent"
                  size="sm"
                  width="full"
                  onPress={finishSetup}
                  testID="profile-finish-setup"
                />
              </View>
            </GenericCard>
          </View>
        ) : null}

        <View className="mb-6 px-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-lg font-semibold text-text-primary" style={displayFont}>
              {t('profile.currentStats')}
            </Text>
            <ShowMoreButton
              onPress={() => setMetricsSheet('history')}
              label={t('profile.history')}
            />
          </View>
          <View className="-mx-1.5 flex-row flex-wrap">
            {isLoadingMetrics || isLoadingUser ? (
              [1, 2, 3, 4].map((i) => (
                <View key={i} className="mb-3 w-1/2 px-1.5">
                  <SkeletonLoader height={80} borderRadius={12} />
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
                  <Text className="w-full px-1.5 pt-2 text-sm text-text-secondary">
                    {t('bodyMetrics.manageMetricData.noEntries')}
                  </Text>
                ) : null}
                {stats.map((stat, index) => (
                  <View key={stat.id} className="mb-3 w-1/2 px-1.5">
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

        {showWeightPrediction &&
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
                  flatStyle={{ backgroundColor: theme.colors.status.brandBright10 }}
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

      {ActiveMetricsModal ? (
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
          dbUser && metrics
            ? {
                dob:
                  asBirthday(dbUser.dateOfBirth) !== null
                    ? formatLocalCalendarDayIso(new Date(dbUser.dateOfBirth as number))
                    : '',
                gender: dbUser.gender,
                units,
                weight: metrics.weight?.toString() || '',
                height: metrics.height?.toString() || '',
                fatPercentage: metrics.bodyFat,
                weightGoal: dbUser.weightGoal ?? 'maintain',
                fitnessGoal: dbUser.fitnessGoal,
                activityLevel: dbUser.activityLevel,
                experience: dbUser.liftingExperience,
              }
            : undefined
        }
      />
    </MasterLayout>
  );
}
