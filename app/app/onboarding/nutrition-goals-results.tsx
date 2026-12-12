import AsyncStorage from '@react-native-async-storage/async-storage';
import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import convert from 'convert';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Lightbulb } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScrollViewInstance } from 'react-native';
import { ActivityIndicator, Platform, Text, View } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { InfoCard } from '@/components/cards/InfoCard';
import { LineChart } from '@/components/charts/LineChart';
import { HealthDisclaimer } from '@/components/HealthDisclaimer';
import { MasterLayout } from '@/components/MasterLayout';
import { CalorieResultFrame } from '@/components/nutrition/CalorieResultFrame';
import { OnboardingScrollScaffold } from '@/components/onboarding/OnboardingScrollScaffold';
import { QuickSetupProgressBar } from '@/components/QuickSetupProgressBar';
import { PlatedMacroTile } from '@/components/skin/PlatedMacroTile';
import { Button } from '@/components/theme/Button';
import {
  CURRENT_ONBOARDING_VERSION,
  TEMP_NUTRITION_PLAN,
  TRAINING_SETUP_DATA,
} from '@/constants/misc';
import {
  CALORIES_FOR_CARBS,
  CALORIES_FOR_FAT,
  CALORIES_FOR_FIBER,
  CALORIES_FOR_PROTEIN,
} from '@/constants/nutrition';
import { type EatingPhase } from '@/database/models';
import { NutritionCheckinService } from '@/database/services/NutritionCheckinService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useCurrentNutritionGoal } from '@/hooks/useCurrentNutritionGoal';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import { applyTrainingSetup } from '@/utils/applyTrainingSetup';
import { localDayKeyPlusCalendarDays, localDayStartMs } from '@/utils/calendarDate';
import { inBackground } from '@/utils/inBackground';
import {
  fiberFromCalories,
  generateWeeklyCheckins,
  inchesToCm,
  NutritionPlan,
} from '@/utils/nutritionCalculator';
import {
  personalizedClosingProgress,
  personalizedTotalFromParam,
  PROFILE_ROUTE,
  resolveResultsCompletion,
} from '@/utils/onboardingRoutes';
import { setOnboardingCompleted } from '@/utils/onboardingService';
import { parseTrainingSetup } from '@/utils/onboardingTraining';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { isPlated, MACRO_TONES } from '@/utils/skin';
import { showSnackbar } from '@/utils/snackbarService';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

const PLATED_MACRO_BAR_HEIGHT = 16;

export default function NutritionGoalsResults() {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const router = useRouter();
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const { units, useBfForCalculations } = useSettings();
  const weightUnitKey = getWeightUnitI18nKey(units);
  const { formatDecimal, formatInteger } = useFormatAppNumber();
  const { formatEnergy, formatEnergyWithUnit, unitLabel } = useEnergyUnit();

  const params = useLocalSearchParams<{
    aiGenerated?: string;
    plan?: string;
    quickSetup?: string;
    personalizedSetup?: string;
    quickTotal?: string;
    context?: string;
  }>();
  const aiGenerated = params.aiGenerated === 'true';
  const isQuickSetup = params.quickSetup === 'true';
  const isPersonalizedSetup = params.personalizedSetup === 'true';
  const personalizedTotal = personalizedTotalFromParam(params.quickTotal);
  const isProfileContext = params.context === 'profile';
  const [isSaving, setIsSaving] = useState(false);
  const [storedPlan, setStoredPlan] = useState<NutritionPlan | null>(null);

  const parsedPlanFromParams = useMemo<NutritionPlan | null>(() => {
    if (params.plan) {
      try {
        return JSON.parse(params.plan) as NutritionPlan;
      } catch {
        return null;
      }
    }

    return null;
  }, [params.plan]);

  useEffect(() => {
    let isMounted = true;

    const loadPlan = async () => {
      if (aiGenerated) {
        try {
          const raw = await AsyncStorage.getItem(TEMP_NUTRITION_PLAN);
          if (raw) {
            try {
              const parsed = JSON.parse(raw) as NutritionPlan;
              if (isMounted) {
                setStoredPlan(parsed);
              }

              return;
            } catch {}
          }
        } catch (e) {
          console.warn('Failed to read stored nutrition plan:', e);
        }
      }

      if (parsedPlanFromParams && isMounted) {
        setStoredPlan(parsedPlanFromParams);
      }
    };

    inBackground(loadPlan(), 'NutritionGoalsResultsScreen.loadPlan');

    return () => {
      isMounted = false;
    };
  }, [aiGenerated, parsedPlanFromParams]);

  const parsedPlan = storedPlan;

  const {
    goal: savedGoal,
    resolvedMacros: savedGoalMacros,
    isLoading: isLoadingGoal,
  } = useCurrentNutritionGoal({
    mode: 'current',
  });

  const displayData = useMemo(() => {
    if (parsedPlan) {
      const weightChange = roundToDecimalPlaces(
        parsedPlan.projectedWeightKg - parsedPlan.currentWeightKg,
        1
      );
      return {
        targetCalories: parsedPlan.targetCalories,
        tdee: parsedPlan.tdee,
        minTargetCalories: parsedPlan.minTargetCalories,
        maxTargetCalories: parsedPlan.maxTargetCalories,
        protein: parsedPlan.protein,
        carbs: parsedPlan.carbs,
        fats: parsedPlan.fats,
        proteinPct: parsedPlan.proteinPct,
        carbsPct: parsedPlan.carbsPct,
        fatsPct: parsedPlan.fatsPct,
        goalLabel: parsedPlan.goalLabel,
        startWeight: parsedPlan.currentWeightKg,
        projectedWeight: parsedPlan.projectedWeightKg,
        weightChange,
        projectionDays: parsedPlan.projectionDays,
        hasProjection: true,
        dailyCalorieDeficit: parsedPlan.dailyCalorieDeficit,
        dailyCalorieSurplus: parsedPlan.dailyCalorieSurplus,
        estimatedFatChangeKg: parsedPlan.estimatedFatChangeKg,
        estimatedLeanChangeKg: parsedPlan.estimatedLeanChangeKg,
        targetBodyFat: parsedPlan.targetBodyFat,
        targetBMI: parsedPlan.targetBMI,
        targetFFMI: parsedPlan.targetFFMI,
      };
    }

    if (savedGoal) {
      const effectiveProtein = savedGoalMacros?.protein ?? savedGoal.protein;
      const effectiveCarbs = savedGoalMacros?.carbs ?? savedGoal.carbs;
      const effectiveFats = savedGoalMacros?.fats ?? savedGoal.fats;
      const effectiveFiber = savedGoalMacros?.fiber ?? savedGoal.fiber;
      const effectiveCalories = savedGoalMacros?.totalCalories ?? savedGoal.totalCalories;

      const totalMacroCals =
        effectiveProtein * CALORIES_FOR_PROTEIN +
        effectiveCarbs * CALORIES_FOR_CARBS +
        effectiveFats * CALORIES_FOR_FAT +
        effectiveFiber * CALORIES_FOR_FIBER;
      const effectiveTotal = totalMacroCals > 0 ? totalMacroCals : effectiveCalories || 1;

      return {
        targetCalories: effectiveCalories,
        protein: effectiveProtein,
        carbs: effectiveCarbs,
        fats: effectiveFats,
        proteinPct: Math.round((effectiveProtein * CALORIES_FOR_PROTEIN * 100) / effectiveTotal),
        carbsPct: Math.round((effectiveCarbs * CALORIES_FOR_CARBS * 100) / effectiveTotal),
        fatsPct: Math.round((effectiveFats * CALORIES_FOR_FAT * 100) / effectiveTotal),
        goalLabel: null,
        startWeight: 0,
        projectedWeight: 0,
        weightChange: 0,
        projectionDays: 0,
        hasProjection: false,
      };
    }

    return null;
  }, [parsedPlan, savedGoal, savedGoalMacros]);

  const projectionLength = 10;
  const projectionData = useMemo(() => {
    if (!displayData?.hasProjection) {
      return [];
    }

    const { startWeight, projectedWeight } = displayData;
    return Array.from({ length: projectionLength }).map((_, i) => {
      const progress = i / (projectionLength - 1);
      const weightKg = startWeight + (projectedWeight - startWeight) * progress;
      const weightDisplay = kgToDisplay(weightKg, units);
      return {
        marker: `${formatDecimal(weightDisplay, 1)} ${t(weightUnitKey)}`,
        x: i,
        y: roundToDecimalPlaces(weightKg, 1),
      };
    });
  }, [displayData, units, t, weightUnitKey, formatDecimal]);

  const eatingPhase = useMemo<EatingPhase>(() => {
    if (!parsedPlan) {
      return savedGoal?.eatingPhase ?? 'maintain';
    }

    if (parsedPlan.targetCalories < parsedPlan.tdee) {
      return 'cut';
    }

    if (parsedPlan.targetCalories > parsedPlan.tdee) {
      return 'bulk';
    }

    return 'maintain';
  }, [parsedPlan, savedGoal]);

  const weightChangeLabel = useMemo(() => {
    if (!displayData) {
      return '';
    }

    if (displayData.weightChange > 0) {
      return t('nutritionGoals.results.estimatedWeightGain');
    }

    if (displayData.weightChange < 0) {
      return t('nutritionGoals.results.estimatedWeightLoss');
    }

    return t('nutritionGoals.results.estimatedMaintenance');
  }, [displayData, t]);

  const trendingIcon =
    displayData && displayData.weightChange > 0 ? 'trending-up' : 'trending-down';

  const isMaintenance = displayData != null && displayData.weightChange === 0;

  const maintenanceMuscleRange = useMemo(() => {
    const exp = parsedPlan?.liftingExperience ?? 'intermediate';
    const ranges: Record<string, string> = {
      beginner: '0.5–2',
      intermediate: '0.25–1',
      advanced: '0.1–0.5',
    };

    return ranges[exp] ?? ranges.intermediate;
  }, [parsedPlan?.liftingExperience]);

  const maintenanceMuscleRangeDisplay = useMemo(() => {
    const parts = maintenanceMuscleRange.split('–').map((s) => parseFloat(s.trim()));
    if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
      return maintenanceMuscleRange;
    }

    const lowDisplay = kgToDisplay(parts[0], units);
    const highDisplay = kgToDisplay(parts[1], units);
    const fmt = (n: number) =>
      n % 1 === 0 ? formatInteger(n, { useGrouping: false }) : formatDecimal(n, 1);
    return `${fmt(lowDisplay)}–${fmt(highDisplay)}`;
  }, [maintenanceMuscleRange, units, formatDecimal, formatInteger]);

  const formatProjectedWeight = useMemo(() => {
    if (!displayData) {
      return '0';
    }

    const d = kgToDisplay(displayData.projectedWeight, units);
    return d % 1 === 0 ? formatInteger(d, { useGrouping: false }) : formatDecimal(d, 1);
  }, [displayData, units, formatDecimal, formatInteger]);

  const formatEstimatedFatChange = useMemo(() => {
    if (!displayData) {
      return '0';
    }

    const d = kgToDisplay(displayData.estimatedFatChangeKg ?? 0, units);
    return d % 1 === 0 ? formatInteger(d, { useGrouping: false }) : formatDecimal(d, 1);
  }, [displayData, units, formatDecimal, formatInteger]);

  const formatEstimatedLeanChange = useMemo(() => {
    if (!displayData) {
      return '0';
    }

    const d = kgToDisplay(displayData.estimatedLeanChangeKg ?? 0, units);
    return d % 1 === 0 ? formatInteger(d, { useGrouping: false }) : formatDecimal(d, 1);
  }, [displayData, units, formatDecimal, formatInteger]);

  const handleAccept = async () => {
    if (!displayData) {
      return;
    }

    setIsSaving(true);
    try {
      if (aiGenerated && parsedPlan) {
        let heightM = 0;
        let currentBodyFatPercent: number | null = null;

        try {
          const [latestHeight, latestBodyFat] = await Promise.all([
            UserMetricService.getLatest('height'),
            UserMetricService.getLatest('body_fat'),
          ]);
          const heightDec = await latestHeight?.getDecrypted();
          const bodyFatDec = await latestBodyFat?.getDecrypted();

          if (heightDec) {
            const rawHeight = heightDec.value;
            const heightUnit = heightDec.unit;
            const heightCm = heightUnit === 'in' ? inchesToCm(rawHeight) : rawHeight;
            heightM = convert(heightCm, 'cm').to('m') as number;
          }

          if (
            useBfForCalculations &&
            bodyFatDec &&
            bodyFatDec.value >= 1 &&
            bodyFatDec.value <= 99
          ) {
            currentBodyFatPercent = bodyFatDec.value;
          }
        } catch (e) {
          console.warn('Could not fetch height/bodyFat for target metrics:', e);
        }

        const fiber = fiberFromCalories(parsedPlan.targetCalories);

        const startDate = Date.now();
        const targetDate = localDayKeyPlusCalendarDays(
          localDayStartMs(new Date(startDate)),
          parsedPlan.projectionDays
        );

        const savedGoal = await NutritionGoalService.saveGoals({
          totalCalories: parsedPlan.targetCalories,
          protein: parsedPlan.protein,
          carbs: parsedPlan.carbs,
          fats: parsedPlan.fats,
          fiber,
          eatingPhase: eatingPhase,
          targetWeight: parsedPlan.projectedWeightKg,
          targetBodyFat: parsedPlan.targetBodyFat,
          targetBMI: parsedPlan.targetBMI,
          targetFFMI: parsedPlan.targetFFMI,
          targetDate,
        });

        if (parsedPlan.projectionDays > 7) {
          const weeklyData = generateWeeklyCheckins(
            parsedPlan,
            startDate,
            targetDate,
            heightM,
            currentBodyFatPercent
          );

          if (weeklyData.length > 0) {
            await NutritionCheckinService.createBatch(savedGoal.id, weeklyData);
          }
        }
      }

      const training = isProfileContext
        ? null
        : parseTrainingSetup(await AsyncStorage.getItem(TRAINING_SETUP_DATA));
      const completion = resolveResultsCompletion({
        context: isProfileContext ? 'profile' : 'onboarding',
        hasTraining: training !== null,
        isWeb: Platform.OS === 'web',
        mode: isPersonalizedSetup ? 'personalized' : 'quick',
        total: personalizedTotalFromParam(params.quickTotal),
      });
      if (completion.applyTraining && training) {
        await applyTrainingSetup(training);
      }

      if (completion.completeOnboarding) {
        await setOnboardingCompleted(CURRENT_ONBOARDING_VERSION);
      } else {
        await AsyncStorage.removeItem(TEMP_NUTRITION_PLAN);
      }

      router.replace(completion.route as never);
    } catch (error) {
      console.error('Error saving nutrition goals:', error);
      showSnackbar('error', t('nutritionGoals.errorSaving'));
    } finally {
      setIsSaving(false);
    }
  };

  const formattedWeightChange = useMemo(() => {
    if (!displayData) {
      return '0';
    }

    const startDisplay = kgToDisplay(displayData.startWeight, units);
    const endDisplay = kgToDisplay(displayData.startWeight + displayData.weightChange, units);
    const changeDisplay = endDisplay - startDisplay;
    const sign = changeDisplay > 0 ? '+' : '';
    const body =
      changeDisplay % 1 === 0
        ? formatInteger(changeDisplay, { useGrouping: false })
        : formatDecimal(changeDisplay, 1);
    return `${sign}${body}`;
  }, [displayData, units, formatDecimal, formatInteger]);

  if (!aiGenerated && isLoadingGoal) {
    return (
      <MasterLayout showNavigationMenu={false}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
        </View>
      </MasterLayout>
    );
  }

  const tones = theme.skin.tones;
  const macroColors =
    isPlated(theme.skin) && tones
      ? {
          protein: tones[MACRO_TONES.protein].fill,
          carbs: tones[MACRO_TONES.carbs].fill,
          fat: tones[MACRO_TONES.fat].fill,
        }
      : {
          protein: theme.colors.status.indigo,
          carbs: theme.colors.accent.primary,
          fat: theme.colors.status.pink,
        };

  const hasCalorieRange =
    displayData?.minTargetCalories !== undefined &&
    displayData?.maxTargetCalories !== undefined &&
    displayData.minTargetCalories !== displayData.maxTargetCalories;

  const formattedCalories = displayData ? formatEnergy(displayData.targetCalories) : '0';

  const formattedCalorieRange = hasCalorieRange
    ? `${formatEnergy(displayData!.minTargetCalories!)} – ${formatEnergy(displayData!.maxTargetCalories!)} ${unitLabel}`
    : null;

  const footer = (
    <>
      <Button
        label={aiGenerated ? t('nutritionGoals.acceptAndContinue') : t('nutritionGoals.continue')}
        variant="gradientCta"
        width="full"
        size="md"
        icon={() => (
          <MaterialIcons name="arrow-forward" size={20} color={theme.colors.text.primary} />
        )}
        iconPosition="right"
        onPress={handleAccept}
        loading={isSaving}
        disabled={isSaving}
        style={{ marginBottom: theme.spacing.margin.sm }}
      />

      {aiGenerated && !isProfileContext ? (
        <>
          <View style={{ height: theme.spacing.margin.md }} />
          <Button
            label={t('nutritionGoals.adjustGoalsManually')}
            variant="outline"
            width="full"
            size="sm"
            onPress={() => {
              router.navigate({
                pathname: '/app/onboarding/nutrition-goals',
                params: {
                  isAdjusting: 'true',
                  quickSetup: isQuickSetup ? 'true' : 'false',
                  personalizedSetup: isPersonalizedSetup ? 'true' : 'false',
                  ...(params.quickTotal ? { quickTotal: String(personalizedTotal) } : {}),
                },
              });
            }}
          />
          <View style={{ height: theme.spacing.margin.md }} />
        </>
      ) : null}

      {isProfileContext ? (
        <>
          <Button
            label={t('nutritionGoals.keepCurrentTargets')}
            variant="outline"
            width="full"
            size="sm"
            disabled={isSaving}
            onPress={async () => {
              await AsyncStorage.removeItem(TEMP_NUTRITION_PLAN);
              router.replace(PROFILE_ROUTE as never);
            }}
          />
          <View style={{ height: theme.spacing.margin.md }} />
        </>
      ) : null}
    </>
  );

  return (
    <OnboardingScrollScaffold
      safeArea={false}
      scrollRef={scrollViewRef}
      header={
        <>
          {isQuickSetup ? <QuickSetupProgressBar current={6} total={7} /> : null}
          {isPersonalizedSetup ? (
            <QuickSetupProgressBar
              current={personalizedClosingProgress('results', personalizedTotal).step}
              total={personalizedTotal}
            />
          ) : null}
        </>
      }
      footer={footer}
    >
      <View className="px-6 py-2" />
      <View className="flex-col items-center px-6 pb-8">
        <View className="mb-8 items-center text-center">
          {aiGenerated ? (
            <View className="mb-3 flex-row items-center gap-1.5">
              <MaterialIcons name="auto-awesome" size={14} color={theme.colors.accent.primary} />
              <Text
                className="text-xs font-semibold"
                style={{ color: theme.colors.accent.primary }}
              >
                {t('nutritionGoals.results.aiCalculationComplete')}
              </Text>
            </View>
          ) : (
            <View className="mb-3 flex-row items-center gap-1.5">
              <MaterialIcons name="tune" size={14} color={theme.colors.text.secondary} />
              <Text
                className="text-xs font-semibold"
                style={{ color: theme.colors.text.secondary }}
              >
                {t('nutritionGoals.results.manualPlanBadge')}
              </Text>
            </View>
          )}

          <Text
            className="mb-2 text-center text-[32px] font-bold leading-[1.1]"
            style={{
              color: theme.colors.text.primary,
              fontSize: theme.typography.fontSize['3xl'],
              fontWeight: theme.typography.fontWeight.bold,
            }}
          >
            {t('nutritionGoals.results.your')} {t('nutritionGoals.results.nutritionPlan')}
          </Text>

          <Text
            className="max-w-[300px] text-center text-[15px] font-normal leading-relaxed"
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.normal,
            }}
          >
            {aiGenerated
              ? t('nutritionGoals.results.aiDescription')
              : t('nutritionGoals.results.manualDescription')}
          </Text>
          <HealthDisclaimer className="mt-3 max-w-[300px] text-center" />
        </View>

        <CalorieResultFrame>
          <Text
            className="mb-1 text-sm font-semibold"
            style={{
              color: addOpacityToHex(theme.colors.text.onAccent, 0.8),
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            {t('nutritionGoals.results.dailyCalorieTarget')}
          </Text>

          <View className="flex-row items-baseline gap-2">
            <Text
              className="text-5xl font-bold"
              style={{
                color: theme.colors.text.onAccent,
                fontSize: theme.typography.fontSize['5xl'],
                fontWeight: theme.typography.fontWeight.bold,
                paddingRight: theme.skin.outline.regular,
                ...displayFont,
              }}
            >
              {formattedCalories}
            </Text>
            <Text
              className="text-xl font-bold"
              style={{
                color: addOpacityToHex(theme.colors.text.onAccent, 0.9),
                fontSize: theme.typography.fontSize.xl,
                fontWeight: theme.typography.fontWeight.bold,
                ...displayFont,
              }}
            >
              {unitLabel}
            </Text>
          </View>

          {hasCalorieRange ? (
            <View className="mt-2">
              <Text
                className="text-sm font-medium"
                style={{
                  color: addOpacityToHex(theme.colors.text.onAccent, 0.7),
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {t('nutritionGoals.results.calorieRange', {
                  range: formattedCalorieRange,
                })}
              </Text>
              <Text
                className="mt-1 text-xs"
                style={{
                  color: addOpacityToHex(theme.colors.text.onAccent, 0.5),
                  fontSize: theme.typography.fontSize.xxs,
                  fontWeight: theme.typography.fontWeight.normal,
                }}
              >
                {t('nutritionGoals.results.bodyFatUncertaintyNote')}
              </Text>
            </View>
          ) : null}

          {displayData?.dailyCalorieDeficit != null || displayData?.dailyCalorieSurplus != null ? (
            <View className="mt-3">
              <Text
                className="text-sm font-medium"
                style={{
                  color: addOpacityToHex(theme.colors.text.onAccent, 0.9),
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {displayData.dailyCalorieDeficit != null
                  ? t('nutritionGoals.results.dailyDeficit', {
                      kcal: formatEnergyWithUnit(displayData.dailyCalorieDeficit),
                    })
                  : t('nutritionGoals.results.dailySurplus', {
                      kcal: formatEnergyWithUnit(displayData.dailyCalorieSurplus!),
                    })}
              </Text>
            </View>
          ) : null}

          {displayData?.goalLabel ? (
            <View
              className="mt-4 flex-row items-center justify-between border-t pt-4"
              style={{
                borderTopColor: addOpacityToHex(theme.colors.text.onAccent, 0.1),
                borderTopWidth: 1,
                marginTop: theme.spacing.margin.md,
                paddingTop: theme.spacing.padding.md,
              }}
            >
              <Text
                className="text-xs font-medium"
                style={{
                  color: addOpacityToHex(theme.colors.text.onAccent, 0.7),
                  fontSize: theme.typography.fontSize.xxs,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {t(`nutritionGoals.results.goalLabels.${displayData.goalLabel}`)}
              </Text>
            </View>
          ) : null}
        </CalorieResultFrame>

        {isPlated(theme.skin) ? (
          <View className="mb-8 w-full flex-row gap-3">
            <PlatedMacroTile
              centered
              macro="protein"
              label={t('nutritionGoals.results.protein')}
              value={t('common.weightFormatG', {
                value: formatInteger(displayData?.protein ?? 0),
              })}
              detail={`${formatInteger(displayData?.proteinPct ?? 0)}%`}
            />
            <PlatedMacroTile
              centered
              macro="carbs"
              label={t('nutritionGoals.results.carbs')}
              value={t('common.weightFormatG', { value: formatInteger(displayData?.carbs ?? 0) })}
              detail={`${formatInteger(displayData?.carbsPct ?? 0)}%`}
            />
            <PlatedMacroTile
              centered
              macro="fat"
              label={t('nutritionGoals.results.fats')}
              value={t('common.weightFormatG', { value: formatInteger(displayData?.fats ?? 0) })}
              detail={`${formatInteger(displayData?.fatsPct ?? 0)}%`}
            />
          </View>
        ) : (
          <View className="mb-8 w-full flex-row gap-3">
            <GenericCard
              variant="flat"
              containerStyle={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: theme.spacing.padding.md,
              }}
            >
              <Text
                className="mb-1 text-center text-xs font-semibold text-indigo-400"
                style={{
                  color: theme.colors.status.indigo,
                  fontSize: theme.typography.fontSize.xxs,
                  fontWeight: theme.typography.fontWeight.bold,
                  marginBottom: theme.spacing.margin.xs,
                }}
              >
                {t('nutritionGoals.results.protein')}
              </Text>
              <Text
                className="text-center text-lg font-semibold leading-tight text-text-primary"
                style={{
                  color: theme.colors.text.primary,
                  fontSize: theme.typography.fontSize.lg,
                  fontWeight: theme.typography.fontWeight.bold,
                }}
              >
                {t('common.weightFormatG', { value: formatInteger(displayData?.protein ?? 0) })}
              </Text>
              <Text
                className="text-center text-[11px] font-medium text-text-tertiary"
                style={{
                  color: theme.colors.text.tertiary,
                  fontSize: theme.typography.fontSize.xs,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {formatInteger(displayData?.proteinPct ?? 0)}%
              </Text>
            </GenericCard>

            <GenericCard
              variant="flat"
              containerStyle={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: theme.spacing.padding.md,
              }}
            >
              <Text
                className="mb-1 text-center text-xs font-semibold"
                style={{
                  color: theme.colors.accent.primary,
                  fontSize: theme.typography.fontSize.xxs,
                  fontWeight: theme.typography.fontWeight.bold,
                  marginBottom: theme.spacing.margin.xs,
                }}
              >
                {t('nutritionGoals.results.carbs')}
              </Text>
              <Text
                className="text-center text-lg font-semibold leading-tight text-text-primary"
                style={{
                  color: theme.colors.text.primary,
                  fontSize: theme.typography.fontSize.lg,
                  fontWeight: theme.typography.fontWeight.bold,
                }}
              >
                {t('common.weightFormatG', { value: formatInteger(displayData?.carbs ?? 0) })}
              </Text>
              <Text
                className="text-center text-[11px] font-medium text-text-tertiary"
                style={{
                  color: theme.colors.text.tertiary,
                  fontSize: theme.typography.fontSize.xxs,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {formatInteger(displayData?.carbsPct ?? 0)}%
              </Text>
            </GenericCard>

            <GenericCard
              variant="flat"
              containerStyle={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: theme.spacing.padding.md,
              }}
            >
              <Text
                className="mb-1 text-center text-xs font-semibold text-pink-400"
                style={{
                  color: theme.colors.status.pink,
                  fontSize: theme.typography.fontSize.xxs,
                  fontWeight: theme.typography.fontWeight.bold,
                  marginBottom: theme.spacing.margin.xs,
                }}
              >
                {t('nutritionGoals.results.fats')}
              </Text>
              <Text
                className="text-center text-lg font-semibold leading-tight text-text-primary"
                style={{
                  color: theme.colors.text.primary,
                  fontSize: theme.typography.fontSize.lg,
                  fontWeight: theme.typography.fontWeight.bold,
                }}
              >
                {t('common.weightFormatG', { value: formatInteger(displayData?.fats ?? 0) })}
              </Text>
              <Text
                className="text-center text-[11px] font-medium text-text-tertiary"
                style={{
                  color: theme.colors.text.tertiary,
                  fontSize: theme.typography.fontSize.xs,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {formatInteger(displayData?.fatsPct ?? 0)}%
              </Text>
            </GenericCard>
          </View>
        )}

        {aiGenerated ? (
          <View className="mb-6 w-full px-2">
            <Text
              className="text-center text-[10px] font-normal italic"
              style={{
                color: theme.colors.text.tertiary,
                fontSize: theme.typography.fontSize.xxs,
                fontWeight: theme.typography.fontWeight.normal,
                lineHeight: 14,
              }}
            >
              {t('nutritionGoals.results.macroSourcesNote')}
            </Text>
          </View>
        ) : null}

        {!aiGenerated && displayData ? (
          <>
            <View className="mb-6 w-full">
              <Text
                className="mb-2 text-center text-xs font-semibold"
                style={{
                  color: theme.colors.text.tertiary,
                  fontSize: theme.typography.fontSize.xxs,
                  fontWeight: theme.typography.fontWeight.semibold,
                  marginBottom: theme.spacing.margin.sm,
                }}
              >
                {t('nutritionGoals.results.macroSplit')}
              </Text>
              <View
                className="h-3 w-full flex-row overflow-hidden rounded-full"
                style={[
                  {
                    borderRadius: theme.borderRadius.full,
                    backgroundColor: theme.colors.background.card,
                  },
                  isPlated(theme.skin) && {
                    height: PLATED_MACRO_BAR_HEIGHT,
                    borderRadius: theme.borderRadius.tag,
                    borderWidth: theme.skin.outline.regular,
                    borderColor: theme.skin.tones?.dark.outline,
                  },
                ]}
              >
                <View
                  style={{
                    width: `${displayData.proteinPct ?? 0}%`,
                    backgroundColor: macroColors.protein,
                    minWidth: displayData.proteinPct ? 4 : 0,
                  }}
                />
                <View
                  style={{
                    width: `${displayData.carbsPct ?? 0}%`,
                    backgroundColor: macroColors.carbs,
                    minWidth: displayData.carbsPct ? 4 : 0,
                  }}
                />
                <View
                  style={{
                    width: `${displayData.fatsPct ?? 0}%`,
                    backgroundColor: macroColors.fat,
                    minWidth: displayData.fatsPct ? 4 : 0,
                  }}
                />
              </View>
              <View className="mt-2 flex-row justify-between px-0.5">
                <Text
                  className="text-[10px] font-medium"
                  style={{
                    color: macroColors.protein,
                    fontSize: theme.typography.fontSize.xxs,
                    fontWeight: theme.typography.fontWeight.medium,
                  }}
                >
                  P {displayData.proteinPct ?? 0}%
                </Text>
                <Text
                  className="text-[10px] font-medium"
                  style={{
                    color: macroColors.carbs,
                    fontSize: theme.typography.fontSize.xxs,
                    fontWeight: theme.typography.fontWeight.medium,
                  }}
                >
                  C {displayData.carbsPct ?? 0}%
                </Text>
                <Text
                  className="text-[10px] font-medium"
                  style={{
                    color: macroColors.fat,
                    fontSize: theme.typography.fontSize.xxs,
                    fontWeight: theme.typography.fontWeight.medium,
                  }}
                >
                  F {displayData.fatsPct ?? 0}%
                </Text>
              </View>
            </View>

            {isPlated(theme.skin) ? (
              <View className="w-full" style={{ marginBottom: theme.spacing.margin.lg }}>
                <InfoCard
                  variant="accent"
                  icon={Lightbulb}
                  expandable={false}
                  label={t('nutritionGoals.results.manualTipsTitle')}
                  message={t('nutritionGoals.results.manualTipsDescription')}
                />
              </View>
            ) : (
              <GenericCard
                variant="flat"
                containerStyle={{
                  width: '100%',
                  marginBottom: theme.spacing.margin.lg,
                  borderWidth: 1,
                  borderColor: theme.colors.accent.primary + '22',
                  padding: theme.spacing.padding.md,
                }}
              >
                <View className="flex-row items-start gap-3">
                  <View
                    className="mt-0.5 rounded-full p-1.5"
                    style={{ backgroundColor: theme.colors.accent.primary10 }}
                  >
                    <MaterialIcons
                      name="lightbulb-outline"
                      size={18}
                      color={theme.colors.accent.primary}
                    />
                  </View>
                  <View className="flex-1">
                    <Text
                      className="mb-1 text-sm font-semibold"
                      style={{
                        color: theme.colors.text.primary,
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.bold,
                      }}
                    >
                      {t('nutritionGoals.results.manualTipsTitle')}
                    </Text>
                    <Text
                      className="text-xs leading-relaxed"
                      style={{
                        color: theme.colors.text.secondary,
                        fontSize: theme.typography.fontSize.xs,
                        fontWeight: theme.typography.fontWeight.normal,
                        lineHeight: 18,
                      }}
                    >
                      {t('nutritionGoals.results.manualTipsDescription')}
                    </Text>
                  </View>
                </View>
              </GenericCard>
            )}
          </>
        ) : null}

        {displayData?.hasProjection ? (
          <GenericCard
            variant="flat"
            containerStyle={{
              width: '100%',
              borderWidth: 1,
              borderColor: `${theme.colors.accent.primary}33`,
              padding: theme.spacing.padding.sm,
            }}
          >
            <View className="mb-2 flex-row items-center gap-2">
              <MaterialIcons
                name={
                  isMaintenance
                    ? 'fitness-center'
                    : (trendingIcon as 'trending-down' | 'trending-up')
                }
                size={18}
                color={theme.colors.accent.primary}
              />
              <Text
                className="text-sm font-semibold text-text-primary"
                style={{
                  color: theme.colors.text.primary,
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: theme.typography.fontWeight.bold,
                }}
              >
                {t('nutritionGoals.results.projectionTitle', {
                  days: displayData.projectionDays,
                })}
              </Text>
            </View>

            {isMaintenance ? (
              <View className="flex-col items-center justify-center py-2">
                <Text
                  className="mb-2 text-base font-semibold text-text-primary"
                  style={{
                    color: theme.colors.text.primary,
                    fontSize: theme.typography.fontSize.base,
                    fontWeight: theme.typography.fontWeight.semibold,
                    marginBottom: theme.spacing.margin.sm,
                  }}
                >
                  {t('nutritionGoals.results.projectionMaintenanceTitle')}
                </Text>
                <Text
                  className="max-w-[280px] text-center text-sm leading-relaxed text-text-tertiary"
                  style={{
                    color: theme.colors.text.secondary,
                    fontSize: theme.typography.fontSize.sm,
                    fontWeight: theme.typography.fontWeight.normal,
                    textAlign: 'center',
                    lineHeight: 20,
                  }}
                >
                  {t('nutritionGoals.results.projectionMaintenanceMuscleGain', {
                    days: displayData.projectionDays,
                    range: maintenanceMuscleRangeDisplay,
                    unit: t(weightUnitKey),
                  })}
                </Text>
              </View>
            ) : (
              <>
                <View className="flex-col items-center justify-center py-1">
                  <Text
                    className="mb-1 text-xs font-medium text-text-tertiary"
                    style={{
                      color: theme.colors.text.secondary,
                      fontSize: theme.typography.fontSize.xxs,
                      fontWeight: theme.typography.fontWeight.medium,
                      marginBottom: theme.spacing.margin.xs,
                    }}
                  >
                    {weightChangeLabel}
                  </Text>
                  <View className="flex-row items-baseline">
                    <Text
                      className="mr-2 text-4xl font-bold text-text-primary"
                      style={{
                        color: theme.colors.text.primary,
                        fontSize: theme.typography.fontSize['4xl'],
                        fontWeight: theme.typography.fontWeight.bold,
                      }}
                    >
                      {formattedWeightChange}
                    </Text>
                    <Text
                      className="text-xl font-bold"
                      style={{
                        color: theme.colors.accent.primary,
                        fontSize: theme.typography.fontSize.xl,
                        fontWeight: theme.typography.fontWeight.bold,
                      }}
                    >
                      {t(weightUnitKey)}
                    </Text>
                  </View>
                  <Text
                    className="max-w-[200px] text-center text-[11px] text-text-tertiary"
                    style={{
                      color: theme.colors.text.tertiary,
                      fontSize: theme.typography.fontSize.xxs,
                      fontWeight: theme.typography.fontWeight.medium,
                      textAlign: 'center',
                      maxWidth: 200,
                    }}
                  >
                    {t('nutritionGoals.results.projectionDescription', {
                      value: formatProjectedWeight,
                      unit: t(weightUnitKey),
                      days: displayData.projectionDays,
                    })}
                  </Text>

                  {displayData.estimatedFatChangeKg != null ||
                  displayData.estimatedLeanChangeKg != null ? (
                    <View
                      className="mt-3 items-center"
                      style={{ marginTop: theme.spacing.margin.sm }}
                    >
                      <View className="flex-row justify-center gap-4">
                        <Text
                          className="text-xs font-medium"
                          style={{
                            color: theme.colors.text.secondary,
                            fontSize: theme.typography.fontSize.xs,
                            fontWeight: theme.typography.fontWeight.medium,
                          }}
                        >
                          {t('nutritionGoals.results.projectionFat', {
                            value: formatEstimatedFatChange,
                            unit: t(weightUnitKey),
                          })}
                        </Text>
                        <Text
                          className="text-xs font-medium"
                          style={{
                            color: theme.colors.text.secondary,
                            fontSize: theme.typography.fontSize.xs,
                            fontWeight: theme.typography.fontWeight.medium,
                          }}
                        >
                          {t('nutritionGoals.results.projectionLean', {
                            value: formatEstimatedLeanChange,
                            unit: t(weightUnitKey),
                          })}
                        </Text>
                      </View>
                      <Text
                        className="mt-1.5 max-w-[260px] text-center text-[10px]"
                        style={{
                          color: theme.colors.text.tertiary,
                          fontSize: theme.typography.fontSize.xxs,
                          marginTop: theme.spacing.margin.xs,
                          textAlign: 'center',
                        }}
                      >
                        {t('nutritionGoals.results.leanMassClarification')}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {projectionData.length > 0 ? (
                  <View className="relative mt-0 w-full">
                    <LineChart
                      data={projectionData.map(({ x, y }) => ({ x, y }))}
                      height={96}
                      chartHeight={72}
                      marginTop={-12}
                      lineColor={theme.colors.accent.primary}
                      areaColor={theme.colors.accent.primary30}
                      lineWidth={3}
                      showLastPoint={true}
                      lastPointSize={6}
                      lastPointStrokeColor={theme.colors.background.card}
                      xDomain={[0, projectionLength - 1]}
                      yDomain={[
                        Math.floor(Math.min(...projectionData.map((d) => d.y)) * 0.95),
                        Math.ceil(Math.max(...projectionData.map((d) => d.y)) * 1.05),
                      ]}
                      marginBottom={4}
                      onInteractionStart={() =>
                        scrollViewRef.current?.setNativeProps({ scrollEnabled: false })
                      }
                      onInteractionEnd={() =>
                        scrollViewRef.current?.setNativeProps({ scrollEnabled: true })
                      }
                    />
                  </View>
                ) : null}

                <Text
                  className="mt-3 text-center text-[10px]"
                  style={{
                    color: theme.colors.text.tertiary,
                    fontSize: theme.typography.fontSize.xxs,
                    marginTop: theme.spacing.margin.sm,
                    textAlign: 'center',
                  }}
                >
                  {t('nutritionGoals.results.formulasBasedOn')}
                </Text>
              </>
            )}
          </GenericCard>
        ) : null}
      </View>
    </OnboardingScrollScaffold>
  );
}
