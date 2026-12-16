import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { useRouter } from 'expo-router';
import { Flame, Info } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { CircadianScienceModal } from '@/components/modals/CircadianScienceModal';
import { PastTdeeWindowNote } from '@/components/nutrition/PastTdeeWindowNote';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { Sticker } from '@/components/skin/Sticker';
import { Button } from '@/components/theme/Button';
import { useSkeletonMask } from '@/components/theme/SkeletonLoader';
import { SkinTag } from '@/components/theme/SkinTag';
import { useCircadianBurn } from '@/hooks/useCircadianBurn';
import { useDefaultNutritionGoals } from '@/hooks/useDefaultNutritionGoals';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEmpiricalTDEE } from '@/hooks/useEmpiricalTDEE';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useNeedsSetup } from '@/hooks/useNeedsSetup';
import { useTheme } from '@/hooks/useTheme';
import { PROFILE_ROUTE, toHref } from '@/utils/onboardingRoutes';
import { isPlated } from '@/utils/skin';

import { GenericCard } from './GenericCard';

export function CaloriesBurnedCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { formatEnergy, formatEnergyWithUnit, unitLabel } = useEnergyUnit();
  const { planData, isLoading: isLoadingPlan } = useDefaultNutritionGoals();
  const {
    tdee: knownTdee,
    historicalWindow,
    isLoading: isLoadingTdee,
  } = useEmpiricalTDEE({ fallbackValue: planData?.tdee ?? null });
  const { needsSetup, finishSetup } = useNeedsSetup();
  const router = useRouter();
  const openProfile = useCallback(() => router.navigate(toHref(PROFILE_ROUTE)), [router]);

  const [modalVisible, setModalVisible] = useState(false);

  const isLoading = knownTdee === null && (isLoadingPlan || isLoadingTdee);
  const tdee = knownTdee ?? 0;
  const mask = useSkeletonMask(isLoading, theme.colors.background.ink10);
  const { blockKey: currentBlockKey, burned, dayProgress } = useCircadianBurn(tdee);
  const caloriesBurned = Math.round(burned);

  const infoButton = (color: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.a11y.moreInfo')}
      onPress={() => setModalVisible(true)}
      hitSlop={12}
      style={{ padding: 4, flexShrink: 0 }}
    >
      <Info size={16} color={color} />
    </Pressable>
  );
  const percent = isLoading ? 0 : Math.round(dayProgress * 100);
  const sciencePanel = (
    <CircadianScienceModal
      visible={modalVisible}
      onClose={() => setModalVisible(false)}
      tdee={tdee}
    />
  );

  const needsData = knownTdee === null && !isLoading;
  const needsDataNotice = (
    <View className="gap-3">
      <Text className="text-sm text-text-secondary">{t('progress.caloriesBurnedNeedsData')}</Text>
      <Button
        label={needsSetup ? t('common.finishSetup') : t('progress.caloriesBurnedOpenProfile')}
        onPress={needsSetup ? finishSetup : openProfile}
        testID={needsSetup ? 'burned-finish-setup' : 'burned-open-profile'}
        variant="secondary"
        size="sm"
        width="full"
      />
    </View>
  );

  if (isPlated(theme.skin)) {
    const { tones } = theme.skin;

    return (
      <>
        <PlatedBandCard
          tone="orange"
          title={t('progress.caloriesBurnedToday')}
          leading={
            <Sticker size={theme.size['8']} tone="paper" tilt={-4}>
              {(ink) => <Flame size={theme.iconSize.md} color={ink} strokeWidth={2.5} />}
            </Sticker>
          }
          trailing={needsData ? undefined : infoButton(tones.orange.ink)}
        >
          <View className="gap-2 p-4">
            {needsData ? (
              needsDataNotice
            ) : (
              <>
                {mask(
                  <Text
                    className="pr-1 text-4xl tabular-nums text-text-primary"
                    style={displayFont}
                  >
                    {formatEnergy(caloriesBurned)}{' '}
                    <Text className="text-lg text-text-secondary">{unitLabel}</Text>
                  </Text>
                )}
                {mask(
                  <Text className="text-sm text-text-secondary">
                    {t('progress.caloriesBurnedSubtitle', { tdee: formatEnergyWithUnit(tdee) })}
                  </Text>
                )}
                {historicalWindow?.fromPastWindow ? (
                  <PastTdeeWindowNote
                    startMs={historicalWindow.startMs}
                    endMs={historicalWindow.endMs}
                  />
                ) : null}
                <View className="h-3 overflow-hidden rounded-tag border border-text-primary">
                  <View className="h-full bg-accent-primary" style={{ width: `${percent}%` }} />
                </View>
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  {mask(
                    <Text className="text-xs font-semibold text-text-secondary">
                      {t('progress.caloriesBurnedProgress', { percent })}
                    </Text>
                  )}
                  {mask(
                    <SkinTag
                      label={t(`progress.circadianPhase.${currentBlockKey}`)}
                      tone="primary"
                      className="rounded-tag px-2 py-0.5"
                    />
                  )}
                </View>
              </>
            )}
          </View>
        </PlatedBandCard>
        {sciencePanel}
      </>
    );
  }

  return (
    <>
      <GenericCard variant="flat">
        <View className="flex flex-col gap-1 p-6">
          <View className="flex-row items-center justify-between gap-2">
            <View className="min-w-0 flex-1 flex-row items-center gap-2">
              <MaterialIcons
                name="local-fire-department"
                size={theme.iconSize.lg}
                color={theme.colors.accent.primary}
              />
              <Text className="text-sm font-medium" style={{ color: theme.colors.accent.primary }}>
                {t('progress.caloriesBurnedToday')}
              </Text>
            </View>
            {needsData ? null : infoButton(theme.colors.text.secondary)}
          </View>

          {needsData ? (
            <View className="mt-2">{needsDataNotice}</View>
          ) : (
            <>
              {mask(
                <Text className="text-3xl font-bold tabular-nums text-text-primary">
                  {formatEnergy(caloriesBurned)}{' '}
                  <Text className="text-lg font-normal text-text-secondary">{unitLabel}</Text>
                </Text>
              )}

              {mask(
                <Text className="mt-1 text-sm text-text-secondary">
                  {t('progress.caloriesBurnedSubtitle', { tdee: formatEnergyWithUnit(tdee) })}
                </Text>
              )}
              {historicalWindow?.fromPastWindow ? (
                <PastTdeeWindowNote
                  startMs={historicalWindow.startMs}
                  endMs={historicalWindow.endMs}
                />
              ) : null}

              <View
                className="mt-4 overflow-hidden rounded-full"
                style={{ height: 4, backgroundColor: theme.colors.background.ink5 }}
              >
                <View
                  className="h-full rounded-full"
                  style={{
                    width: `${percent}%`,
                    backgroundColor: theme.colors.accent.primary,
                  }}
                />
              </View>

              <View className="mt-2 flex-row items-center justify-between">
                {mask(
                  <Text
                    className="text-xs font-semibold"
                    style={{ color: theme.colors.text.secondary }}
                  >
                    {t('progress.caloriesBurnedProgress', { percent })}
                  </Text>
                )}
                {mask(
                  <Text
                    className="text-[10px] font-semibold"
                    style={{ color: theme.colors.accent.primary }}
                  >
                    {t(`progress.circadianPhase.${currentBlockKey}`)}
                  </Text>
                )}
              </View>
            </>
          )}
        </View>
      </GenericCard>

      {sciencePanel}
    </>
  );
}
