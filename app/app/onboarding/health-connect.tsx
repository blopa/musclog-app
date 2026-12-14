import { useLocalSearchParams, useRouter } from 'expo-router';
import { Dumbbell, Moon, RefreshCw, Scale, UtensilsCrossed } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, Text, View } from 'react-native';

import { HealthCategoryCard } from '@/components/cards/HealthCategoryCard';
import { MaybeLaterButton } from '@/components/MaybeLaterButton';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { ScreenLayout } from '@/components/ScreenLayout';
import { SkinBox, useSkinInk } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { useHealthConnectPermissions } from '@/hooks/useHealthConnectPermissions';
import { useScrollFade } from '@/hooks/useScrollFade';
import { useSyncTracking } from '@/hooks/useSyncTracking';
import { useTheme } from '@/hooks/useTheme';
import { openHealthConnectInstall } from '@/utils/healthConnectInstall';

export default function HealthConnectScreen() {
  const theme = useTheme();
  const errorInk = useSkinInk('error');
  const { t } = useTranslation();
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useState(false);
  const [permissionsRequested, setPermissionsRequested] = useState(false);
  const { scrollProps, FadeIndicator } = useScrollFade();

  const { nextRoute, quickStep, quickTotal } = useLocalSearchParams<{
    nextRoute?: string;
    quickStep?: string;
    quickTotal?: string;
  }>();
  const resolvedNextRoute = nextRoute ?? '/app/onboarding/landing';
  const quickStepNum = quickStep ? Number(quickStep) : null;
  const quickTotalNum = quickTotal ? Number(quickTotal) : 5;

  const {
    status,
    isAvailable,
    isInitializing,
    hasAllPermissions,
    hasAnyPermission,
    permissionStats,
    requestPermissions,
    openSettings,
    openDataManagement,
    permissionPromptLocked,
    needsHealthConnectInstall,
    error: hcError,
  } = useHealthConnectPermissions();

  const { enableSync, isSyncing, error: syncError } = useSyncTracking();
  const isUnsupportedPlatform = Platform.OS === 'web' || status === 'NOT_SUPPORTED';
  let primaryLabel = t('onboarding.healthConnect.allowHealthAccess');
  if (isUnsupportedPlatform || hasAllPermissions) {
    primaryLabel = t('onboarding.healthConnect.continue');
  } else if (needsHealthConnectInstall) {
    primaryLabel = t('onboarding.healthConnect.installHealthConnect');
  } else if (permissionPromptLocked) {
    primaryLabel = t('onboarding.healthConnect.openHealthConnectSettings');
  } else if (permissionsRequested || hasAnyPermission) {
    primaryLabel = t('onboarding.healthConnect.reviewHealthAccess');
  }

  const grantedPermissionLabels =
    permissionStats?.permissions
      .filter((permission) => permission.read || permission.write)
      .map((permission) => {
        switch (permission.recordType) {
          case 'Height':
            return t('onboarding.healthConnect.permissionTypes.height');
          case 'Weight':
            return t('onboarding.healthConnect.permissionTypes.weight');
          case 'BodyFat':
            return t('onboarding.healthConnect.permissionTypes.bodyFat');
          case 'Nutrition':
            return t('onboarding.healthConnect.permissionTypes.nutrition');
          case 'TotalCaloriesBurned':
            return t('onboarding.healthConnect.permissionTypes.totalCalories');
          case 'ActiveCaloriesBurned':
            return t('onboarding.healthConnect.permissionTypes.activeCalories');
          case 'BasalMetabolicRate':
            return t('onboarding.healthConnect.permissionTypes.basalMetabolicRate');
          case 'ExerciseSession':
            return t('onboarding.healthConnect.permissionTypes.exerciseSession');
          case 'Distance':
            return t('onboarding.healthConnect.permissionTypes.distance');
          case 'LeanBodyMass':
            return t('onboarding.healthConnect.permissionTypes.leanBodyMass');
          case 'Steps':
            return t('onboarding.healthConnect.permissionTypes.steps');
          default:
            return permission.recordType;
        }
      })
      .join(', ') ?? '';

  return (
    <ScreenLayout>
      <View style={{ flex: 1 }}>
        {quickStepNum != null ? (
          <QuickSetupProgressBar current={quickStepNum} total={quickTotalNum} />
        ) : null}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          {...scrollProps}
        >
          <View className="flex-col items-center px-6 pt-12">
            <View className="mb-8 w-full gap-4 text-center">
              <View className="flex-row flex-wrap items-center justify-center">
                <Text
                  className="text-center font-bold text-text-primary"
                  style={{
                    fontSize: theme.typography.fontSize['3xl'],
                    lineHeight: theme.typography.fontSize['3xl'] * 1.1,
                  }}
                >
                  {t('onboarding.healthConnect.connectYour')}{' '}
                </Text>
                <Text
                  style={{
                    color: theme.colors.text.primary,
                    fontSize: theme.typography.fontSize['3xl'],
                    fontWeight: theme.typography.fontWeight.bold,
                    lineHeight: theme.typography.fontSize['3xl'] * 1.1,
                  }}
                >
                  {t('onboarding.healthConnect.health')}
                </Text>
              </View>
              <Text
                className="text-center font-normal leading-relaxed"
                style={{
                  fontSize: theme.typography.fontSize.base,
                  color: theme.colors.text.secondary,
                  maxWidth: '85%',
                  alignSelf: 'center',
                }}
              >
                {t('onboarding.healthConnect.description')}
              </Text>
            </View>

            <View className="mb-8 w-full flex-row flex-wrap gap-3">
              <HealthCategoryCard
                icon={UtensilsCrossed}
                label={t('onboarding.healthConnect.categories.nutrition')}
                backgroundColor={theme.colors.status.indigo10}
                iconColor={theme.colors.status.indigoLight}
              />

              <HealthCategoryCard
                icon={Scale}
                label={t('onboarding.healthConnect.categories.weight')}
                backgroundColor={theme.colors.accent.primary20}
                iconColor={theme.colors.status.brandBright}
              />

              <HealthCategoryCard
                icon={Moon}
                label={t('onboarding.healthConnect.categories.sleep')}
                backgroundColor={theme.colors.accent.primary10}
                iconColor={theme.colors.accent.primary}
              />

              <HealthCategoryCard
                icon={Dumbbell}
                label={t('onboarding.healthConnect.categories.bodyComposition')}
                backgroundColor={theme.colors.status.purple10}
                iconColor={theme.colors.status.purple}
              />
            </View>
          </View>
          <View className="px-6 pb-6">
            {hcError || syncError ? (
              <SkinBox
                tone="error"
                className="mb-4 rounded-control p-3"
                style={{ backgroundColor: theme.colors.status.error10 }}
              >
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.sm,
                    color: errorInk ?? theme.colors.status.error,
                  }}
                >
                  {hcError?.getUserMessage() || syncError?.getUserMessage()}
                </Text>
              </SkinBox>
            ) : null}

            {isUnsupportedPlatform ? null : (
              <Text
                className="mb-4 text-center"
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  color: theme.colors.text.secondary,
                }}
              >
                {permissionPromptLocked
                  ? t('onboarding.healthConnect.promptLocked')
                  : t(
                      Platform.OS === 'ios'
                        ? 'onboarding.healthConnect.primingIos'
                        : 'onboarding.healthConnect.primingAndroid'
                    )}
              </Text>
            )}

            {hasAnyPermission ? (
              <>
                <Text
                  className="mb-2 text-center"
                  style={{
                    fontSize: theme.typography.fontSize.sm,
                    color: theme.colors.text.secondary,
                  }}
                >
                  {Platform.OS === 'ios'
                    ? t('onboarding.healthConnect.accessCount', {
                        granted: permissionStats?.granted || 0,
                        total: permissionStats?.total || 0,
                      })
                    : t('onboarding.healthConnect.connectedCount', {
                        granted: permissionStats?.granted || 0,
                        total: permissionStats?.total || 0,
                      })}
                </Text>
                {grantedPermissionLabels ? (
                  <Text
                    className="mb-3 text-center"
                    style={{
                      fontSize: theme.typography.fontSize.xs,
                      color: theme.colors.text.tertiary,
                    }}
                  >
                    {Platform.OS === 'ios'
                      ? t('onboarding.healthConnect.requestedTypes', {
                          types: grantedPermissionLabels,
                        })
                      : t('onboarding.healthConnect.connectedTypes', {
                          types: grantedPermissionLabels,
                        })}
                  </Text>
                ) : null}
              </>
            ) : null}

            {isInitializing || isSyncing || isProcessing ? (
              <View className="mb-4 flex-row items-center justify-center gap-2">
                <ThemedActivityIndicator size="small" color={theme.colors.status.brandBright} />
                <Text
                  style={{
                    fontSize: theme.typography.fontSize.sm,
                    color: theme.colors.text.secondary,
                  }}
                >
                  {isInitializing ? t('onboarding.healthConnect.initializing') : null}
                  {isSyncing ? t('onboarding.healthConnect.syncing') : null}
                  {isProcessing ? t('onboarding.healthConnect.processing') : null}
                </Text>
              </View>
            ) : null}

            <Button
              label={primaryLabel}
              onPress={async () => {
                setIsProcessing(true);
                try {
                  if (isUnsupportedPlatform) {
                    router.navigate(resolvedNextRoute as any);
                    return;
                  }

                  if (needsHealthConnectInstall) {
                    await openHealthConnectInstall();
                    return;
                  }

                  if (!isAvailable) {
                    await openSettings();
                    return;
                  }

                  if (hasAllPermissions) {
                    await enableSync();
                    router.navigate(resolvedNextRoute as any);
                    return;
                  }

                  if (permissionPromptLocked) {
                    // Android ignores the permission sheet after two dismissals, so send the
                    // person to Health Connect itself instead of a request that does nothing.
                    await openSettings();
                    return;
                  }

                  setPermissionsRequested(true);
                  const granted = await requestPermissions();

                  if (granted) {
                    await enableSync();
                    router.navigate(resolvedNextRoute as any);
                    return;
                  }

                  if (hasAnyPermission) {
                    await (Platform.OS === 'ios' ? openDataManagement() : openSettings());
                  }
                } catch (error) {
                  console.error('Error setting up Health Connect:', error);
                } finally {
                  setIsProcessing(false);
                }
              }}
              icon={hasAllPermissions ? undefined : RefreshCw}
              iconPosition="left"
              variant="gradientCta"
              size="md"
              width="full"
              disabled={isInitializing || isSyncing || isProcessing}
            />
            <MaybeLaterButton
              onPress={() => {
                router.navigate(resolvedNextRoute as any);
              }}
              text={t('onboarding.healthConnect.maybeLater')}
            />

            <Text
              className="mt-4 text-center leading-relaxed"
              style={{
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.text.tertiary,
              }}
            >
              {t('onboarding.healthConnect.privacyStatement')}
            </Text>
          </View>
        </ScrollView>
        {FadeIndicator}
      </View>
    </ScreenLayout>
  );
}
