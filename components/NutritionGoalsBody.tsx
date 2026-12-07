import convert from 'convert';
import { differenceInCalendarDays } from 'date-fns';
import {
  Activity,
  Beef,
  Calendar,
  ChevronRight,
  Droplet,
  Leaf,
  Minus,
  Percent,
  Plus,
  Scale,
  TrendingUp,
  Wheat,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';
import {
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  CALORIES_FOR_CARBS,
  CALORIES_FOR_FAT,
  CALORIES_FOR_FIBER,
  CALORIES_FOR_PROTEIN,
} from '@/constants/nutrition';
import { type EatingPhase } from '@/database/models';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { useUser } from '@/hooks/useUser';
import i18n from '@/lang/lang';
import { localDayStartMs } from '@/utils/calendarDate';
import {
  type ResolvedMacros,
  resolveDynamicGoalPreview,
  resolveGoalTrajectoryCalories,
} from '@/utils/dynamicNutritionTarget';
import { handleError } from '@/utils/handleError';
import {
  bmiFromWeightAndHeightM,
  calculateMacros,
  calculateNutritionPlan,
  eatingPhaseToWeightGoal,
  ffmiFromWeightHeightAndBodyFat,
  fiberFromCalories,
  getEffectiveKcalPerKgGoalChange,
} from '@/utils/nutritionCalculator';
import { isDynamicNutritionGoalValid } from '@/utils/nutritionGoalHelpers';
import { type GoalSafetyWarning, goalSafetyWarnings } from '@/utils/nutritionSafety';
import {
  displayToKg,
  kgToDisplay,
  storedHeightToCm,
  storedWeightToKg,
} from '@/utils/unitConversion';

import { HealthDisclaimer } from './HealthDisclaimer';
import { DatePickerInput } from './modals/DatePickerInput';
import { DatePickerModal } from './modals/DatePickerModal';
import { PastTdeeWindowNote } from './nutrition/PastTdeeWindowNote';
import { TargetFieldHeader } from './nutrition/TargetFieldHeader';
import {
  createMacroDraft,
  macroDraftReducer,
  type MacroKey,
  macroLimitsFor,
  type MacroPlan,
} from './nutritionGoalsMacroDraft';
import { Button } from './theme/Button';
import { MacrosPizzaChart } from './theme/MacrosPizzaChart';
import { SegmentedControl } from './theme/SegmentedControl';
import { StepperInlineInput } from './theme/StepperInlineInput';

const CALORIES_STEP = 12;
const DEFAULT_TARGET_WEIGHT_KG = 75;

const GOAL_SAFETY_WARNING_KEYS: Record<GoalSafetyWarning, string> = {
  belowMinimum: 'nutritionGoals.safety.belowMinimum',
  underweightCut: 'nutritionGoals.safety.underweightCut',
  goalUnderweight: 'nutritionGoals.safety.goalUnderweight',
};

export type NutritionGoals = {
  targetMode?: import('@/database/models/NutritionGoal').NutritionTargetMode;
  totalCalories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  eatingPhase: EatingPhase;
  targetWeight: number | null;
  targetBodyFat: number | null;
  targetBMI: number | null;
  targetFFMI: number | null;
  targetDate?: number | null;
  goalStartDate?: number | null;
  isDynamic?: boolean;
};

export type NutritionGoalsInitialValues = Partial<NutritionGoals> & {
  totalCalories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  eatingPhase: EatingPhase;
  isDynamic?: boolean;
};

type NutritionGoalsModalBodyProps = {
  onSave?: (goals: NutritionGoals) => void;
  onFormChange?: (goals: NutritionGoals | null) => void;
  initialGoals: NutritionGoalsInitialValues;
  showSaveButton?: boolean;
  showSubtitle?: boolean;
  showGoalStartDate?: boolean;
  hideEatingPhase?: boolean;
};

function targetModeFromValue(value: string): 'manual' | 'daily' | 'weekly' {
  if (value === 'weekly') {
    return 'weekly';
  }

  if (value === 'daily') {
    return 'daily';
  }

  return 'manual';
}

function getMacroInsight(
  proteinPercentage: number,
  carbsPercentage: number,
  fatsPercentage: number
) {
  if (carbsPercentage <= 15 && fatsPercentage >= 55 && fatsPercentage <= 65) {
    return {
      title: i18n.t('nutritionGoals.dietTypes.keto.title'),
      subtitle: i18n.t('nutritionGoals.dietTypes.keto.subtitle'),
    };
  }

  if (carbsPercentage <= 25 && carbsPercentage > 15 && fatsPercentage >= 45) {
    return {
      title: i18n.t('nutritionGoals.dietTypes.lowCarb.title'),
      subtitle: i18n.t('nutritionGoals.dietTypes.lowCarb.subtitle'),
    };
  }

  if (proteinPercentage >= 35) {
    if (carbsPercentage >= 40) {
      return {
        title: i18n.t('nutritionGoals.dietTypes.highProteinMuscle.title'),
        subtitle: i18n.t('nutritionGoals.dietTypes.highProteinMuscle.subtitle'),
      };
    } else {
      return {
        title: i18n.t('nutritionGoals.dietTypes.highProteinFatLoss.title'),
        subtitle: i18n.t('nutritionGoals.dietTypes.highProteinFatLoss.subtitle'),
      };
    }
  }

  if (carbsPercentage >= 50) {
    return {
      title: i18n.t('nutritionGoals.dietTypes.highCarb.title'),
      subtitle: i18n.t('nutritionGoals.dietTypes.highCarb.subtitle'),
    };
  }

  if (
    carbsPercentage >= 30 &&
    carbsPercentage <= 50 &&
    proteinPercentage >= 25 &&
    proteinPercentage <= 40 &&
    fatsPercentage >= 20 &&
    fatsPercentage <= 40
  ) {
    return {
      title: i18n.t('nutritionGoals.dietTypes.balanced.title'),
      subtitle: i18n.t('nutritionGoals.dietTypes.balanced.subtitle'),
    };
  }

  if (fatsPercentage >= 40 && fatsPercentage <= 50) {
    return {
      title: i18n.t('nutritionGoals.dietTypes.moderateFat.title'),
      subtitle: i18n.t('nutritionGoals.dietTypes.moderateFat.subtitle'),
    };
  }

  if (fatsPercentage < 20) {
    return {
      title: i18n.t('nutritionGoals.dietTypes.lowFat.title'),
      subtitle: i18n.t('nutritionGoals.dietTypes.lowFat.subtitle'),
    };
  }

  return {
    title: i18n.t('nutritionGoals.dietTypes.custom.title'),
    subtitle: i18n.t('nutritionGoals.dietTypes.custom.subtitle'),
  };
}

function MacrosDistributionChart({
  protein,
  carbs,
  fats,
  fiber = 0,
}: {
  protein: number;
  carbs: number;
  fats: number;
  fiber?: number;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();

  const totalCals =
    protein * CALORIES_FOR_PROTEIN +
    carbs * CALORIES_FOR_CARBS +
    fats * CALORIES_FOR_FAT +
    fiber * CALORIES_FOR_FIBER;

  const proteinPercentage =
    totalCals > 0 ? ((protein * CALORIES_FOR_PROTEIN) / totalCals) * 100 : 0;
  const carbsPercentage = totalCals > 0 ? ((carbs * CALORIES_FOR_CARBS) / totalCals) * 100 : 0;
  const fatsPercentage = totalCals > 0 ? ((fats * CALORIES_FOR_FAT) / totalCals) * 100 : 0;
  const fiberPercentage = totalCals > 0 ? ((fiber * CALORIES_FOR_FIBER) / totalCals) * 100 : 0;

  const macroInsight = getMacroInsight(proteinPercentage, carbsPercentage, fatsPercentage);

  return (
    <View className="items-center py-10">
      <Text className="mb-6 text-sm font-semibold text-text-secondary opacity-60">
        {t('nutritionGoals.macrosDistribution')}
      </Text>

      <MacrosPizzaChart
        protein={protein * CALORIES_FOR_PROTEIN}
        carbs={carbs * CALORIES_FOR_CARBS}
        fats={fats * CALORIES_FOR_FAT}
        fiber={fiber * CALORIES_FOR_FIBER}
        insightMessage={macroInsight}
      />

      <View className="mt-8 flex-row flex-wrap justify-center gap-x-6 gap-y-3 px-4">
        <View className="flex-row items-center gap-2">
          <View
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: theme.colors.macros.protein.bg }}
          />
          <Text className="text-xs text-text-secondary">
            {formatInteger(Math.round(proteinPercentage))}% {t('food.macros.proteinLegend')}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: theme.colors.macros.carbs.bg }}
          />
          <Text className="text-xs text-text-secondary">
            {formatInteger(Math.round(carbsPercentage))}% {t('food.macros.carbsLegend')}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: theme.colors.macros.fat.bg }}
          />
          <Text className="text-xs text-text-secondary">
            {formatInteger(Math.round(fatsPercentage))}% {t('food.macros.fatLegend')}
          </Text>
        </View>
        {fiber > 0 ? (
          <View className="flex-row items-center gap-2">
            <View
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: theme.colors.macros.fiber.bg }}
            />
            <Text className="text-xs text-text-secondary">
              {formatInteger(Math.round(fiberPercentage))}% {t('food.macros.fiberLegend')}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function NutritionGoalsBody({
  onSave,
  onFormChange,
  initialGoals,
  showSaveButton = true,
  showSubtitle = true,
  showGoalStartDate = false,
  hideEatingPhase = false,
}: NutritionGoalsModalBodyProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width: screenWidth } = useWindowDimensions();
  const { units } = useSettings();
  const { formatEnergy, formatEnergyWithUnit, unitLabel, toDisplay, kcalAfterEdit } =
    useEnergyUnit();
  const calorieFieldText = useCallback(
    (kcal: number) => String(Math.round(toDisplay(kcal))),
    [toDisplay]
  );
  const showIcons = screenWidth >= 415;
  const defaultGoalStartDate = showGoalStartDate ? localDayStartMs(new Date()) : null;
  const [macroDraft, dispatchMacros] = useReducer(
    macroDraftReducer,
    initialGoals,
    createMacroDraft
  );
  const { phase: eatingPhase, totalCalories, macros } = macroDraft;
  const { protein, carbs, fats, fiber } = macros;
  const macroMax = macroLimitsFor(eatingPhase);
  const [chosenTargetWeight, setTargetWeight] = useState<number | null>(
    initialGoals.targetWeight != null ? kgToDisplay(initialGoals.targetWeight, units) : null
  );
  const [targetBodyFat, setTargetBodyFat] = useState<number | null>(
    initialGoals.targetBodyFat || null
  );
  const [targetDate, setTargetDate] = useState<number | null>(initialGoals.targetDate ?? null);
  const [goalStartDate, setGoalStartDate] = useState<number | null>(
    initialGoals.goalStartDate ?? defaultGoalStartDate
  );
  const [isTargetDatePickerVisible, setIsTargetDatePickerVisible] = useState(false);
  const [isGoalStartDatePickerVisible, setIsGoalStartDatePickerVisible] = useState(false);
  const [targetMode, setTargetMode] = useState(
    initialGoals.targetMode ?? (initialGoals.isDynamic ? 'daily' : 'manual')
  );
  const isDynamic = targetMode === 'daily';
  const [userHeightM, setUserHeightM] = useState<number | null>(null);
  const [latestWeightKg, setLatestWeightKg] = useState<number | null>(null);
  const [latestBodyFatPercent, setLatestBodyFatPercent] = useState<number | null>(null);
  const [isCalorieEditing, setIsCalorieEditing] = useState(false);
  const [calorieInputValue, setCalorieInputValue] = useState('');
  const calorieInputRef = useRef<TextInputInstance>(null);

  const targetWeight =
    isDynamic && chosenTargetWeight === null
      ? kgToDisplay(latestWeightKg ?? DEFAULT_TARGET_WEIGHT_KG, units)
      : chosenTargetWeight;
  const targetWeightKg = targetWeight != null ? displayToKg(targetWeight, units) : null;

  const [targetBMI, setTargetBMI] = useKeyedState<number | null>(
    (previous) => {
      if (previous === undefined) {
        return initialGoals.targetBMI || null;
      }

      if (previous.value === null || userHeightM === null || targetWeightKg === null) {
        return previous.value;
      }

      return bmiFromWeightAndHeightM(targetWeightKg, userHeightM);
    },
    [targetWeightKg, userHeightM]
  );

  const [targetFFMI, setTargetFFMI] = useKeyedState<number | null>(
    (previous) => {
      if (previous === undefined) {
        return initialGoals.targetFFMI || null;
      }

      if (
        previous.value === null ||
        userHeightM === null ||
        targetWeightKg === null ||
        !targetBodyFat
      ) {
        return previous.value;
      }

      return ffmiFromWeightHeightAndBodyFat(targetWeightKg, userHeightM, targetBodyFat);
    },
    [targetWeightKg, targetBodyFat, userHeightM]
  );

  const setMacro = (key: MacroKey, value: number) => {
    dispatchMacros({ type: 'setMacro', key, value });
  };

  useEffect(() => {
    void UserMetricService.getLatest('height')
      .then(async (metric) => {
        if (!metric) {
          return;
        }

        const dec = await metric.getDecrypted();
        if (dec == null) {
          return;
        }

        const cm = storedHeightToCm(dec.value, dec.unit);
        setUserHeightM(convert(cm, 'cm').to('m') as number);
      })
      .catch((error: unknown) => {
        void handleError(error, 'NutritionGoalsBody.loadHeight', { showSnackbar: false });
      });
  }, []);

  useEffect(() => {
    void UserMetricService.getLatest('weight')
      .then(async (metric) => {
        if (!metric) {
          return;
        }

        const dec = await metric.getDecrypted();
        if (dec != null) {
          setLatestWeightKg(storedWeightToKg(dec.value, dec.unit));
        }
      })
      .catch((error: unknown) => {
        void handleError(error, 'NutritionGoalsBody.loadWeight', { showSnackbar: false });
      });

    void UserMetricService.getLatest('body_fat')
      .then(async (metric) => {
        if (!metric) {
          return;
        }

        const dec = await metric.getDecrypted();
        if (dec != null) {
          setLatestBodyFatPercent(dec.value);
        }
      })
      .catch((error: unknown) => {
        void handleError(error, 'NutritionGoalsBody.loadBodyFat', { showSnackbar: false });
      });
  }, []);

  const { user } = useUser();
  const { disableMinimumCalories, useBfForCalculations } = useSettings();

  const planForPhase = (nextPhase: EatingPhase): MacroPlan | null => {
    if (!user || latestWeightKg == null || userHeightM == null) {
      return null;
    }

    const heightCm = userHeightM * 100;
    const age = user.getAge();
    const fitnessGoal = user.fitnessGoal ?? 'general';
    const activityLevel = Math.max(1, Math.min(5, user.activityLevel ?? 2)) as 1 | 2 | 3 | 4 | 5;
    const liftingExperience = user.liftingExperience ?? 'intermediate';
    const gender = user.gender ?? 'other';

    try {
      const plan = calculateNutritionPlan({
        gender,
        weightKg: latestWeightKg,
        heightCm,
        age,
        activityLevel,
        weightGoal: eatingPhaseToWeightGoal(nextPhase),
        fitnessGoal,
        liftingExperience,
        bodyFatPercent: useBfForCalculations ? (latestBodyFatPercent ?? undefined) : undefined,
        disableMinimumCalories,
      });

      let finalCalories = plan.targetCalories;
      if (nextPhase !== 'maintain' && targetDate != null && targetWeight != null) {
        const targetWeightKg = displayToKg(targetWeight, units);
        const daysToGoal = differenceInCalendarDays(new Date(targetDate), new Date());
        const weightDeltaKg = targetWeightKg - latestWeightKg;
        const directionMatches =
          (nextPhase === 'cut' && weightDeltaKg < -0.1) ||
          (nextPhase === 'bulk' && weightDeltaKg > 0.1);

        if (daysToGoal > 0 && directionMatches) {
          finalCalories = resolveGoalTrajectoryCalories({
            tdee: plan.tdee,
            bmr: plan.bmr,
            eatingPhase: nextPhase,
            currentWeightKg: latestWeightKg,
            targetWeightKg,
            remainingDays: daysToGoal,
            gender,
            liftingExperience,
            bodyFatPercent: useBfForCalculations ? (latestBodyFatPercent ?? undefined) : undefined,
            disableMinimumCalories,
          });
        }
      }

      const macros = calculateMacros(finalCalories, fitnessGoal, {
        weightKg: latestWeightKg,
        bodyFatPercent: useBfForCalculations ? (latestBodyFatPercent ?? undefined) : undefined,
        heightCm,
        goalWeightKg: targetWeight != null ? displayToKg(targetWeight, units) : undefined,
        weightGoal: eatingPhaseToWeightGoal(nextPhase),
      });

      return {
        totalCalories: finalCalories,
        macros: {
          protein: macros.protein,
          carbs: macros.carbs,
          fats: macros.fats,
          fiber: fiberFromCalories(finalCalories),
        },
      };
    } catch {
      return null;
    }
  };

  const handleEatingPhaseChange = (nextPhase: EatingPhase) => {
    dispatchMacros({
      type: 'setPhase',
      phase: nextPhase,
      plan: macroDraft.pristine ? planForPhase(nextPhase) : null,
    });
  };

  const tdeeEstimate = useMemo<number | null>(() => {
    if (!user || latestWeightKg == null || userHeightM == null) {
      return null;
    }

    try {
      const plan = calculateNutritionPlan({
        gender: user.gender ?? 'other',
        weightKg: latestWeightKg,
        heightCm: userHeightM * 100,
        age: user.getAge(),
        activityLevel: Math.max(1, Math.min(5, user.activityLevel ?? 2)) as 1 | 2 | 3 | 4 | 5,
        weightGoal: 'maintain',
        fitnessGoal: user.fitnessGoal ?? 'general',
        liftingExperience: user.liftingExperience ?? 'intermediate',
        bodyFatPercent: useBfForCalculations ? (latestBodyFatPercent ?? undefined) : undefined,
        disableMinimumCalories,
      });

      return plan.tdee;
    } catch {
      return null;
    }
  }, [
    user,
    latestWeightKg,
    userHeightM,
    useBfForCalculations,
    latestBodyFatPercent,
    disableMinimumCalories,
  ]);

  const effectiveKcalPerKgHint = useMemo(() => {
    if (
      latestWeightKg == null ||
      targetWeight == null ||
      eatingPhase === 'maintain' ||
      (targetDate ?? null) == null
    ) {
      return null;
    }

    const targetWeightKg = displayToKg(targetWeight, units);
    const kcalPerKg = getEffectiveKcalPerKgGoalChange(
      eatingPhaseToWeightGoal(eatingPhase),
      latestWeightKg,
      targetWeightKg,
      useBfForCalculations ? (latestBodyFatPercent ?? undefined) : undefined,
      user?.gender ?? 'other',
      user?.liftingExperience ?? 'intermediate'
    );

    if (kcalPerKg == null || !Number.isFinite(kcalPerKg)) {
      return null;
    }

    const value = units === 'imperial' ? kcalPerKg * 0.453592 : kcalPerKg;
    return Math.round(value);
  }, [
    eatingPhase,
    latestBodyFatPercent,
    latestWeightKg,
    targetDate,
    targetWeight,
    units,
    useBfForCalculations,
    user?.gender,
    user?.liftingExperience,
  ]);

  const handleCaloriesChange = (kcal: number) => {
    dispatchMacros({ type: 'setCalories', kcal });
  };

  const handleCaloriePress = () => {
    setCalorieInputValue(calorieFieldText(totalCalories));
    setIsCalorieEditing(true);
    setTimeout(() => {
      calorieInputRef.current?.focus();
    }, 100);
  };

  const handleCalorieSubmit = () => {
    calorieInputRef.current?.blur();
  };

  const handleCalorieBlur = () => {
    setIsCalorieEditing(false);
    const num = parseInt(calorieInputValue, 10);
    if (!Number.isNaN(num)) {
      handleCaloriesChange(kcalAfterEdit(totalCalories, num));
    } else {
      setCalorieInputValue(calorieFieldText(totalCalories));
    }
  };

  const isDynamicValid = isDynamicNutritionGoalValid({
    isDynamic,
    targetWeight: targetWeight != null ? displayToKg(targetWeight, units) : null,
    targetDate,
  });

  const canPreviewDynamicGoal =
    isDynamic && isDynamicValid && targetWeight != null && targetDate != null;

  const [previewAttempt, retryPreview] = useReducer((attempt: number) => attempt + 1, 0);
  const [previewState, setPreviewState] = useKeyedState<
    { status: 'pending' } | { status: 'error' } | { status: 'ready'; preview: ResolvedMacros }
  >(
    () => ({ status: 'pending' }),
    [canPreviewDynamicGoal, eatingPhase, targetWeight, targetDate, units, previewAttempt]
  );

  const dynamicPreview = previewState.status === 'ready' ? previewState.preview : null;
  const previewUnavailable = canPreviewDynamicGoal && previewState.status !== 'ready';

  useEffect(() => {
    if (!isDynamic || !isDynamicValid || targetWeight == null || targetDate == null) {
      return;
    }

    let cancelled = false;
    resolveDynamicGoalPreview(
      {
        eatingPhase,
        targetWeight: displayToKg(targetWeight, units),
        targetDate,
      },
      new Date()
    )
      .then((preview) => {
        if (!cancelled) {
          setPreviewState(preview ? { status: 'ready', preview } : { status: 'error' });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewState({ status: 'error' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    eatingPhase,
    isDynamic,
    isDynamicValid,
    setPreviewState,
    targetDate,
    targetWeight,
    units,
    previewAttempt,
  ]);

  const effectiveCalories = isDynamic
    ? (dynamicPreview?.totalCalories ?? totalCalories)
    : totalCalories;
  const effectiveProtein = isDynamic ? (dynamicPreview?.protein ?? protein) : protein;
  const effectiveCarbs = isDynamic ? (dynamicPreview?.carbs ?? carbs) : carbs;
  const effectiveFats = isDynamic ? (dynamicPreview?.fats ?? fats) : fats;
  const effectiveFiber = isDynamic ? (dynamicPreview?.fiber ?? fiber) : fiber;
  const effectiveTdeeEstimate = isDynamic ? (dynamicPreview?.tdee ?? tdeeEstimate) : tdeeEstimate;

  useEffect(() => {
    if (onFormChange) {
      onFormChange(
        previewUnavailable
          ? null
          : {
              totalCalories: effectiveCalories,
              protein: effectiveProtein,
              carbs: effectiveCarbs,
              fats: effectiveFats,
              fiber: effectiveFiber,
              eatingPhase,
              targetWeight: targetWeight != null ? displayToKg(targetWeight, units) : null,
              targetBodyFat,
              targetBMI,
              targetFFMI,
              targetDate,
              goalStartDate,
              isDynamic,
              targetMode,
            }
      );
    }
  }, [
    previewUnavailable,
    effectiveCalories,
    effectiveProtein,
    effectiveCarbs,
    effectiveFats,
    effectiveFiber,
    eatingPhase,
    targetWeight,
    targetBodyFat,
    targetBMI,
    targetFFMI,
    targetDate,
    goalStartDate,
    isDynamic,
    targetMode,
    onFormChange,
    units,
  ]);

  const handleSave = useCallback(() => {
    if (previewUnavailable) {
      return;
    }

    onSave?.({
      totalCalories: effectiveCalories,
      protein: effectiveProtein,
      carbs: effectiveCarbs,
      fats: effectiveFats,
      fiber: effectiveFiber,
      eatingPhase,
      targetWeight: targetWeight != null ? displayToKg(targetWeight, units) : null,
      targetBodyFat,
      targetBMI,
      targetFFMI,
      targetDate,
      goalStartDate,
      isDynamic,
      targetMode,
    } as NutritionGoals);
  }, [
    previewUnavailable,
    effectiveCalories,
    effectiveCarbs,
    effectiveFats,
    effectiveFiber,
    effectiveProtein,
    eatingPhase,
    goalStartDate,
    isDynamic,
    targetMode,
    onSave,
    targetBMI,
    targetBodyFat,
    targetDate,
    targetFFMI,
    targetWeight,
    units,
  ]);

  const webScrollViewStyle =
    Platform.OS === 'web'
      ? ({
          touchAction: 'pan-y',
        } as any)
      : {};

  const setTargetWeightAction = {
    label: t('editFitnessDetails.fatPercentageNotSet'),
    onPress: () => {
      setTargetWeight(kgToDisplay(DEFAULT_TARGET_WEIGHT_KG, units));
    },
  };
  const clearTargetWeightAction = isDynamic
    ? null
    : {
        label: t('common.clear'),
        onPress: () => {
          setTargetWeight(null);
        },
      };

  return (
    <ScrollView className="flex-1" showsVerticalScrollIndicator={false} style={webScrollViewStyle}>
      <View className="gap-4 px-6 pb-6 pt-2">
        {showSubtitle ? (
          <Text className="mb-2 text-sm text-text-secondary">{t('nutritionGoals.subtitle')}</Text>
        ) : null}

        <View className="gap-2">
          <Text className="ml-1 text-sm font-medium text-text-secondary">
            {t('nutritionGoals.goalMode')}
          </Text>
          <SegmentedControl
            options={[
              { label: t('nutritionGoals.modeOptions.manual'), value: 'manual' },
              { label: t('nutritionGoals.modeOptions.daily'), value: 'daily' },
              { label: t('nutritionGoals.modeOptions.weekly'), value: 'weekly' },
            ]}
            value={targetMode}
            onValueChange={(val) => setTargetMode(targetModeFromValue(val))}
          />
          <Text className="px-1 text-sm text-text-secondary">
            {t(`nutritionGoals.modeHints.${targetMode}`)}
          </Text>
        </View>

        {isDynamic ? (
          <View
            className="rounded-card border p-4"
            style={{
              borderColor: theme.colors.border.brand,
              backgroundColor: theme.colors.accent.primary10,
            }}
          >
            {previewUnavailable && previewState.status === 'error' ? (
              <View>
                <Text accessibilityRole="alert" className="text-sm text-text-secondary">
                  {t('common.error')}
                </Text>
                <Button label={t('snackbar.retry')} onPress={retryPreview} />
              </View>
            ) : null}
            {previewUnavailable && previewState.status !== 'error' ? (
              <Text className="text-sm text-text-secondary">{t('common.loading')}</Text>
            ) : null}
            {previewUnavailable ? null : (
              <Text className="text-sm text-text-secondary">
                {t('nutritionGoals.dynamicInfo', {
                  kcal: formatEnergyWithUnit(effectiveCalories),
                })}
              </Text>
            )}
          </View>
        ) : null}

        {!isDynamic ? (
          <View
            className="relative mb-6 overflow-hidden rounded-card border p-6"
            style={{
              borderColor: theme.colors.border.brand,
              backgroundColor: theme.colors.background.cardElevated,
            }}
          >
            <View className="relative z-10 items-center">
              <Text className="mb-1 text-xs font-medium text-text-secondary">
                {t('nutritionGoals.totalDailyCalories')}
              </Text>
              <View className="w-full flex-row items-center justify-center gap-3">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.a11y.decrease')}
                  onPress={() => handleCaloriesChange(totalCalories - CALORIES_STEP)}
                  className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
                  style={{ backgroundColor: theme.colors.background.ink10 }}
                  hitSlop={12}
                >
                  <Minus size={theme.iconSize.lg} color={theme.colors.text.primary} />
                </Pressable>

                <View className="min-w-0 shrink flex-row flex-wrap items-baseline justify-center gap-x-2">
                  {isCalorieEditing ? (
                    <TextInput
                      ref={calorieInputRef}
                      value={calorieInputValue}
                      onChangeText={setCalorieInputValue}
                      onBlur={handleCalorieBlur}
                      onSubmitEditing={handleCalorieSubmit}
                      keyboardType="numeric"
                      className="p-0 text-center text-4xl font-bold tabular-nums text-text-primary"
                      style={{
                        minWidth: 80,
                        color: theme.colors.text.primary,
                      }}
                      returnKeyType="done"
                      selectTextOnFocus
                    />
                  ) : (
                    <Pressable onPress={handleCaloriePress}>
                      <Text className="text-4xl font-bold tabular-nums text-text-primary">
                        {formatEnergy(totalCalories)}
                      </Text>
                    </Pressable>
                  )}
                  <Text className="text-lg font-semibold text-accent-primary">{unitLabel}</Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.a11y.increase')}
                  onPress={() => handleCaloriesChange(totalCalories + CALORIES_STEP)}
                  className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
                  style={{ backgroundColor: theme.colors.background.ink10 }}
                  hitSlop={12}
                >
                  <Plus size={theme.iconSize.lg} color={theme.colors.text.primary} />
                </Pressable>
              </View>

              {effectiveTdeeEstimate != null ? (
                <View className="mt-3 items-center gap-1">
                  <Text className="text-xs text-text-secondary">
                    {t('nutritionGoals.tdeeHint', {
                      kcal: formatEnergyWithUnit(effectiveTdeeEstimate),
                    })}
                  </Text>
                  {isDynamic && dynamicPreview?.pastEmpiricalWindow ? (
                    <PastTdeeWindowNote
                      startMs={dynamicPreview.pastEmpiricalWindow.startMs}
                      endMs={dynamicPreview.pastEmpiricalWindow.endMs}
                      className="text-center text-xs text-text-secondary"
                    />
                  ) : null}
                  {Math.abs(effectiveCalories - effectiveTdeeEstimate) >= 10 ? (
                    <Text
                      className="text-xs font-semibold"
                      style={{
                        color:
                          effectiveCalories < effectiveTdeeEstimate
                            ? theme.colors.status.error
                            : theme.colors.status.brandBright,
                      }}
                    >
                      {effectiveCalories < effectiveTdeeEstimate
                        ? t('nutritionGoals.calorieDeficit', {
                            kcal: formatEnergyWithUnit(effectiveTdeeEstimate - effectiveCalories),
                          })
                        : t('nutritionGoals.calorieSurplus', {
                            kcal: formatEnergyWithUnit(effectiveCalories - effectiveTdeeEstimate),
                          })}
                    </Text>
                  ) : (
                    <Text className="text-xs font-semibold text-accent-primary">
                      {t('nutritionGoals.atMaintenance')}
                    </Text>
                  )}
                  {effectiveKcalPerKgHint != null ? (
                    <Text className="text-center text-[11px] text-text-secondary">
                      {t(
                        units === 'imperial'
                          ? 'nutritionGoals.kcalPerLbTissueHint'
                          : 'nutritionGoals.kcalPerKgTissueHint',
                        { kcal: formatEnergyWithUnit(effectiveKcalPerKgHint) }
                      )}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>
        ) : null}

        {!hideEatingPhase ? (
          <View className="gap-2">
            <Text className="ml-1 text-sm font-medium text-text-secondary">
              {t('editFitnessDetails.eatingPhase')}
            </Text>
            <SegmentedControl
              options={[
                { label: t('editFitnessDetails.cut'), value: 'cut' },
                { label: t('editFitnessDetails.maintain'), value: 'maintain' },
                { label: t('editFitnessDetails.bulk'), value: 'bulk' },
              ]}
              value={eatingPhase}
              onValueChange={(val) => handleEatingPhaseChange(val as EatingPhase)}
            />
          </View>
        ) : null}

        {showGoalStartDate ? (
          <View className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-2 overflow-hidden rounded-card border border-border-accent bg-bg-card p-4">
            <View className="min-w-0 shrink grow basis-[150px] flex-row items-center gap-3 pr-2">
              {showIcons ? (
                <View
                  className="h-8 w-8 flex-shrink-0 items-center justify-center rounded-control"
                  style={{ backgroundColor: theme.colors.accent.primary20 }}
                >
                  <Calendar size={theme.iconSize.sm} color={theme.colors.status.brandBright} />
                </View>
              ) : null}
              <View className="min-w-0 flex-1">
                <Text className="font-semibold text-text-primary">
                  {t('nutritionGoals.goalStartDate')}
                </Text>
                <Text className="text-xs text-text-tertiary" numberOfLines={1}>
                  {t('nutritionGoals.goalStartDateSublabel')}
                </Text>
              </View>
            </View>
            <View className="min-w-0 shrink grow basis-[170px] flex-row items-center justify-end gap-2">
              <View className="min-w-0 flex-1 overflow-hidden">
                <DatePickerInput
                  className="min-w-0 flex-1"
                  embedded
                  hideLabel
                  variant="compact"
                  dateDisplay="single-line"
                  alignDateContentEnd
                  showLeadingIcon={!showIcons}
                  selectedDate={goalStartDate != null ? new Date(goalStartDate) : new Date()}
                  unset={goalStartDate == null}
                  unsetPlaceholder={t('nutritionGoals.goalStartDateToday')}
                  onPress={() => setIsGoalStartDatePickerVisible(true)}
                  onClear={() => setGoalStartDate(null)}
                  clearLabel={t('nutritionGoals.targetDateClear')}
                  showClearButton
                />
              </View>
            </View>
          </View>
        ) : null}

        {isGoalStartDatePickerVisible ? (
          <DatePickerModal
            visible={isGoalStartDatePickerVisible}
            onClose={() => setIsGoalStartDatePickerVisible(false)}
            selectedDate={goalStartDate != null ? new Date(goalStartDate) : new Date()}
            onDateSelect={(date) => {
              setGoalStartDate(localDayStartMs(date));
              setIsGoalStartDatePickerVisible(false);
            }}
          />
        ) : null}

        {!isDynamic ? (
          <>
            <Text
              className="mb-2 mt-8 font-bold text-text-secondary"
              style={{ fontSize: theme.typography.fontSize.xs }}
            >
              {t('nutritionGoals.dailyMacroTargets')}
            </Text>
            <View className="gap-4">
              <StepperInlineInput
                label={t('nutritionGoals.protein')}
                subtitle={t('nutritionGoals.perGram', { energy: formatEnergyWithUnit(4) })}
                value={protein}
                unit="g"
                maxFractionDigits={0}
                icon={showIcons ? Beef : undefined}
                iconSize="sm"
                onIncrement={() => setMacro('protein', Math.min(macroMax.protein, protein + 1))}
                onDecrement={() => setMacro('protein', Math.max(0, protein - 1))}
                onChangeValue={(val) => setMacro('protein', val)}
              />
              <StepperInlineInput
                label={t('nutritionGoals.carbohydrates')}
                subtitle={t('nutritionGoals.perGram', { energy: formatEnergyWithUnit(4) })}
                value={carbs}
                unit="g"
                maxFractionDigits={0}
                icon={showIcons ? Wheat : undefined}
                iconSize="sm"
                onIncrement={() => setMacro('carbs', Math.min(macroMax.carbs, carbs + 1))}
                onDecrement={() => setMacro('carbs', Math.max(0, carbs - 1))}
                onChangeValue={(val) => setMacro('carbs', val)}
              />
              <StepperInlineInput
                label={t('nutritionGoals.fats')}
                subtitle={t('nutritionGoals.perGram', { energy: formatEnergyWithUnit(9) })}
                value={fats}
                unit="g"
                maxFractionDigits={0}
                icon={showIcons ? Droplet : undefined}
                iconSize="sm"
                onIncrement={() => setMacro('fats', Math.min(macroMax.fats, fats + 1))}
                onDecrement={() => setMacro('fats', Math.max(0, fats - 1))}
                onChangeValue={(val) => setMacro('fats', val)}
              />
              <StepperInlineInput
                label={t('food.macros.fiber')}
                subtitle={t('nutritionGoals.perGram', { energy: formatEnergyWithUnit(2) })}
                value={fiber}
                unit="g"
                maxFractionDigits={0}
                icon={showIcons ? Leaf : undefined}
                iconSize="sm"
                onIncrement={() => setMacro('fiber', Math.min(macroMax.fiber, fiber + 1))}
                onDecrement={() => setMacro('fiber', Math.max(0, fiber - 1))}
                onChangeValue={(val) => setMacro('fiber', val)}
              />
            </View>

            <MacrosDistributionChart protein={protein} carbs={carbs} fats={fats} fiber={fiber} />
          </>
        ) : null}

        <Text
          className="mb-2 mt-8 font-bold text-text-secondary"
          style={{ fontSize: theme.typography.fontSize.xs }}
        >
          {t('nutritionGoals.targetBodyMetrics')}
        </Text>
        <View className="gap-4">
          <View className="gap-3">
            <TargetFieldHeader
              label={t('nutritionGoals.targetWeight')}
              required={isDynamic}
              action={targetWeight === null ? setTargetWeightAction : clearTargetWeightAction}
            />
            {targetWeight !== null ? (
              <StepperInlineInput
                label={t('nutritionGoals.targetWeight')}
                subtitle={t('nutritionGoals.sublabels.targetWeight', {
                  unit: units === 'metric' ? 'kg' : 'lbs',
                })}
                value={targetWeight}
                unit={units === 'metric' ? 'kg' : 'lbs'}
                maxFractionDigits={1}
                icon={showIcons ? Scale : undefined}
                iconSize="sm"
                onIncrement={() => {
                  setTargetWeight(
                    Math.min(kgToDisplay(200, units), Math.round((targetWeight + 1) * 10) / 10)
                  );
                }}
                onDecrement={() => {
                  setTargetWeight(
                    Math.max(kgToDisplay(30, units), Math.round((targetWeight - 1) * 10) / 10)
                  );
                }}
                onChangeValue={(value) => {
                  setTargetWeight(value);
                }}
              />
            ) : null}
          </View>

          <View className="gap-3">
            <TargetFieldHeader
              label={t('nutritionGoals.targetBodyFat')}
              action={
                targetBodyFat === null
                  ? {
                      label: t('editFitnessDetails.fatPercentageNotSet'),
                      onPress: () => setTargetBodyFat(15),
                    }
                  : { label: t('common.clear'), onPress: () => setTargetBodyFat(null) }
              }
            />
            {targetBodyFat !== null ? (
              <StepperInlineInput
                label={t('nutritionGoals.targetBodyFat')}
                subtitle={t('nutritionGoals.sublabels.targetBodyFat')}
                value={targetBodyFat}
                unit="%"
                maxFractionDigits={0}
                icon={showIcons ? Percent : undefined}
                iconSize="sm"
                onIncrement={() => setTargetBodyFat(Math.min(50, targetBodyFat + 1))}
                onDecrement={() => setTargetBodyFat(Math.max(5, targetBodyFat - 1))}
                onChangeValue={setTargetBodyFat}
              />
            ) : null}
          </View>

          <View className="gap-3">
            <TargetFieldHeader
              label={t('nutritionGoals.targetBMI')}
              action={
                targetBMI === null
                  ? {
                      label: t('editFitnessDetails.fatPercentageNotSet'),
                      onPress: () => {
                        if (userHeightM !== null && targetWeight !== null) {
                          const weightKg = displayToKg(targetWeight, units);
                          setTargetBMI(bmiFromWeightAndHeightM(weightKg, userHeightM));
                        } else {
                          setTargetBMI(23.5);
                        }
                      },
                    }
                  : { label: t('common.clear'), onPress: () => setTargetBMI(null) }
              }
            />
            {targetBMI !== null ? (
              <StepperInlineInput
                label={t('nutritionGoals.targetBMI')}
                subtitle={t('nutritionGoals.sublabels.targetBMI')}
                value={targetBMI}
                unit="index"
                maxFractionDigits={1}
                icon={showIcons ? TrendingUp : undefined}
                iconSize="sm"
                onIncrement={() => setTargetBMI(Math.min(40, targetBMI + 0.1))}
                onDecrement={() => setTargetBMI(Math.max(15, targetBMI - 0.1))}
                onChangeValue={setTargetBMI}
              />
            ) : null}
          </View>

          <View className="gap-3">
            <TargetFieldHeader
              label={t('nutritionGoals.targetFFMI')}
              action={
                targetFFMI === null
                  ? {
                      label: t('editFitnessDetails.fatPercentageNotSet'),
                      onPress: () => {
                        if (userHeightM !== null && targetWeight !== null && targetBodyFat) {
                          const weightKg = displayToKg(targetWeight, units);
                          setTargetFFMI(
                            ffmiFromWeightHeightAndBodyFat(weightKg, userHeightM, targetBodyFat)
                          );
                        } else {
                          setTargetFFMI(21.0);
                        }
                      },
                    }
                  : { label: t('common.clear'), onPress: () => setTargetFFMI(null) }
              }
            />
            {targetFFMI !== null ? (
              <StepperInlineInput
                label={t('nutritionGoals.targetFFMI')}
                subtitle={t('nutritionGoals.sublabels.targetFFMI')}
                value={targetFFMI}
                unit="index"
                maxFractionDigits={1}
                icon={showIcons ? Activity : undefined}
                iconSize="sm"
                onIncrement={() => setTargetFFMI(Math.min(30, targetFFMI + 0.1))}
                onDecrement={() => setTargetFFMI(Math.max(15, targetFFMI - 0.1))}
                onChangeValue={setTargetFFMI}
              />
            ) : null}
          </View>

          <View
            className="flex-row flex-wrap items-center justify-between gap-3 overflow-hidden rounded-card border bg-bg-card p-4"
            style={{
              borderColor:
                isDynamic && targetDate === null
                  ? theme.colors.status.error
                  : theme.colors.border.brand,
            }}
          >
            <View className="min-w-0 shrink grow basis-[120px] flex-row items-center gap-3 pr-2">
              {showIcons ? (
                <View
                  className="h-8 w-8 flex-shrink-0 items-center justify-center rounded-control"
                  style={{ backgroundColor: theme.colors.accent.primary20 }}
                >
                  <Calendar size={theme.iconSize.sm} color={theme.colors.status.brandBright} />
                </View>
              ) : null}
              <View className="min-w-0 flex-1">
                <Text className="font-semibold text-text-primary">
                  {t('nutritionGoals.targetDate')}
                  {isDynamic ? <Text style={{ color: theme.colors.status.error }}> *</Text> : null}
                </Text>
                <Text className="text-xs text-text-tertiary" numberOfLines={1}>
                  {t('nutritionGoals.targetDateSublabel')}
                </Text>
              </View>
            </View>
            <View className="min-w-0 shrink grow basis-[96px] flex-row items-center justify-end gap-2">
              <View className="min-w-0 flex-1 overflow-hidden">
                <DatePickerInput
                  className="min-w-0 flex-1"
                  embedded
                  hideLabel
                  variant="compact"
                  dateDisplay="single-line"
                  alignDateContentEnd
                  showLeadingIcon={!showIcons}
                  selectedDate={targetDate != null ? new Date(targetDate) : new Date()}
                  unset={targetDate == null}
                  unsetPlaceholder={t('nutritionGoals.targetDateNotSet')}
                  onPress={() => setIsTargetDatePickerVisible(true)}
                  onClear={() => setTargetDate(null)}
                  clearLabel={t('nutritionGoals.targetDateClear')}
                  showClearButton={!isDynamic}
                />
              </View>
            </View>
          </View>
        </View>

        {isTargetDatePickerVisible ? (
          <DatePickerModal
            visible={isTargetDatePickerVisible}
            onClose={() => setIsTargetDatePickerVisible(false)}
            selectedDate={targetDate != null ? new Date(targetDate) : new Date()}
            onDateSelect={(date) => {
              setTargetDate(localDayStartMs(date));
              setIsTargetDatePickerVisible(false);
            }}
          />
        ) : null}

        <View className="mt-6 gap-2">
          {!previewUnavailable
            ? goalSafetyWarnings({
                calories: effectiveCalories,
                gender: user?.gender ?? 'other',
                isCut: eatingPhase === 'cut',
                weightKg: latestWeightKg,
                heightM: userHeightM,
                targetWeightKg: targetWeight != null ? displayToKg(targetWeight, units) : null,
              }).map((warning) => (
                <Text
                  key={warning}
                  accessibilityRole="alert"
                  style={{
                    color: theme.colors.status.error,
                    fontSize: theme.typography.fontSize.sm,
                  }}
                >
                  {t(GOAL_SAFETY_WARNING_KEYS[warning])}
                </Text>
              ))
            : null}
          <HealthDisclaimer />
        </View>

        {showSaveButton ? (
          <View
            className="mt-8 border-t pt-6"
            style={{ borderTopColor: theme.colors.background.ink5 }}
          >
            {isDynamic && !isDynamicValid ? (
              <Text
                className="mb-4 text-center"
                style={{ color: theme.colors.status.error, fontSize: theme.typography.fontSize.sm }}
              >
                {t('nutritionGoals.dynamicRequiredFields')}
              </Text>
            ) : null}
            <Button
              label={t('nutritionGoals.saveGoals')}
              icon={ChevronRight}
              iconPosition="right"
              variant="gradientCta"
              size="md"
              width="full"
              onPress={handleSave}
              disabled={!isDynamicValid || previewUnavailable}
            />
            <Text
              className="mt-4 text-center text-text-secondary"
              style={{ fontSize: theme.typography.fontSize.xs }}
            >
              {t('nutritionGoals.settingsNote')}
            </Text>
          </View>
        ) : null}
      </View>
      <View pointerEvents="none" style={{ height: theme.spacing.padding['4xl'] }} />
    </ScrollView>
  );
}
