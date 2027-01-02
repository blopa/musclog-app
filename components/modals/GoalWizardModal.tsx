import { addMonths, addWeeks, differenceInCalendarDays } from 'date-fns';
import {
  AlertTriangle,
  ChevronLeft,
  Lightbulb,
  Scale,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { InfoCard } from 'platework/src/components/InfoCard';
import { StepperInlineInput } from 'platework/src/components/StepperInlineInput';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { PlatedOptionCard, PlatedOptionTile } from 'platework/src/skin/PlatedOptionRow';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { isPlated } from 'platework/src/theme/skin';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { type NutritionGoals } from '@/components/NutritionGoalsBody';
import { type EatingPhase } from '@/database/models';
import { UserMetricService } from '@/database/services/UserMetricService';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { clampBodyDisplay, isPlausibleBodyInput } from '@/utils/bodyLimits';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { FullScreenModal } from './FullScreenModal';

type GoalType = 'lose' | 'maintain' | 'gain';
type WizardStepKey = 'goal_type' | 'goal_weight' | 'target_date';

type GoalWizardModalProps = {
  visible: boolean;
  onClose: () => void;
  onComplete: (prefill: Partial<NutritionGoals>) => void;
};

const EATING_PHASE_MAP: Record<GoalType, EatingPhase> = {
  lose: 'cut',
  maintain: 'maintain',
  gain: 'bulk',
};

const getGoalWeightTipKey = (goalType: GoalType | null, units: 'metric' | 'imperial'): string => {
  if (goalType === 'gain') {
    return units === 'imperial'
      ? 'goalsManagement.goalWizard.goalWeight.tipGainImperial'
      : 'goalsManagement.goalWizard.goalWeight.tipGain';
  }

  return 'goalsManagement.goalWizard.goalWeight.tipLoseBF';
};

type GoalOptionCardProps = {
  icon: React.ReactNode;
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  index: number;
};

function GoalOptionCard({
  icon,
  title,
  description,
  selected,
  onPress,
  index,
}: GoalOptionCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();

  if (isPlated(theme.skin)) {
    return (
      <PlatedOptionCard
        index={index}
        selected={selected}
        accessibilityRole="button"
        onPress={onPress}
      >
        {({ ink, inkSoft }) => (
          <>
            <PlatedOptionTile index={index} art={icon} />
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-bold" style={[displayFont, { color: ink }]}>
                {title}
              </Text>
              <Text className="text-xs" style={{ color: inkSoft }}>
                {description}
              </Text>
            </View>
          </>
        )}
      </PlatedOptionCard>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: selected }}
      onPress={onPress}
      className="active:opacity-85"
    >
      <View
        style={{
          borderRadius: 16,
          borderWidth: selected ? 2 : 1,
          borderColor: selected ? theme.colors.accent.primary : theme.colors.border.light,
          backgroundColor: selected ? theme.colors.tint.primary10 : theme.colors.background.card,
          padding: 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <View
          style={{
            borderRadius: 12,
            padding: 10,
            backgroundColor: selected ? theme.colors.tint.primary20 : theme.colors.background.card,
          }}
        >
          {icon}
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontSize: theme.typography.fontSize.base,
              fontWeight: theme.typography.fontWeight.bold,
              color: selected ? theme.colors.accent.primary : theme.colors.text.primary,
              marginBottom: 2,
            }}
          >
            {title}
          </Text>
          <Text
            style={{
              fontSize: theme.typography.fontSize.sm,
              color: theme.colors.text.secondary,
            }}
          >
            {description}
          </Text>
        </View>
        {selected ? (
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: theme.colors.accent.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: theme.colors.text.onAccent,
              }}
            />
          </View>
        ) : (
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              borderWidth: 1.5,
              borderColor: theme.colors.border.light,
            }}
          />
        )}
      </View>
    </Pressable>
  );
}

export function GoalWizardModal({ visible, onClose, onComplete }: GoalWizardModalProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const plated = isPlated(skin);
  const { t, i18n } = useTranslation();
  const { units, weightUnit } = useSettings();
  const { formatDecimal } = useFormatAppNumber();

  const defaultWeightDisplay = units === 'imperial' ? 154 : 70;

  const [isLoadingWeight, setIsLoadingWeight] = useKeyedState<boolean>(
    (previous) => (previous === undefined || (visible && units !== null) ? true : previous.value),
    [visible ? units : null]
  );
  const [currentWeightKg, setCurrentWeightKg] = useState<number | null>(null);
  const [hasBodyFatData, setHasBodyFatData] = useState(false);

  const [currentStepIndex, setCurrentStepIndex] = useSubModalState(visible, 0);
  const [goalType, setGoalType] = useSubModalState<GoalType | null>(visible, null);
  const [goalWeightDisplay, setGoalWeightDisplay] = useKeyedState<number>(
    (previous) => (previous === undefined || !visible ? defaultWeightDisplay : previous.value),
    [visible]
  );
  const [targetDate, setTargetDate] = useSubModalState<Date | null>(visible, null);
  const [hasManuallySetTargetDate, setHasManuallySetTargetDate] = useSubModalState(visible, false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);

  useEffect(() => {
    if (!visible) {
      return;
    }

    Promise.all([
      UserMetricService.getUserBodyWeightKgForVolume(),
      UserMetricService.getLatest('body_fat'),
    ])
      .then(([kg, bodyFatMetric]) => {
        if (kg > 0) {
          setCurrentWeightKg(kg);
          setGoalWeightDisplay(Math.round(kgToDisplay(kg, units) * 10) / 10);
        } else {
          setCurrentWeightKg(null);
          setGoalWeightDisplay(defaultWeightDisplay);
        }

        setHasBodyFatData(bodyFatMetric !== null);
      })
      .catch(() => {
        setCurrentWeightKg(null);
        setHasBodyFatData(false);
        setGoalWeightDisplay(defaultWeightDisplay);
      })
      .finally(() => setIsLoadingWeight(false));
  }, [visible, units, defaultWeightDisplay, setGoalWeightDisplay, setIsLoadingWeight]);

  const steps = useMemo<WizardStepKey[]>(() => {
    const s: WizardStepKey[] = ['goal_type'];
    if (goalType && goalType !== 'maintain') {
      s.push('goal_weight');
    }

    s.push('target_date');
    return s;
  }, [goalType]);

  const currentStep = steps[currentStepIndex];
  const isLastStep = currentStepIndex === steps.length - 1;
  const isFirstStep = currentStepIndex === 0;
  const progress = (currentStepIndex + 1) / steps.length;

  const canAdvance = useMemo(() => {
    switch (currentStep) {
      case 'goal_type':
        return goalType !== null;
      case 'goal_weight':
        return isPlausibleBodyInput('weight', goalWeightDisplay, units);
      case 'target_date':
        return targetDate !== null;
      default:
        return true;
    }
  }, [currentStep, goalType, goalWeightDisplay, targetDate, units]);

  const calculateEstimatedTargetDate = (weightDisplay: number = goalWeightDisplay): Date | null => {
    if (!goalType || goalType === 'maintain' || !currentWeightKg) {
      return null;
    }

    const goalWeightKg = displayToKg(weightDisplay, units);
    const weightDeltaKg = Math.abs(goalWeightKg - currentWeightKg);
    if (weightDeltaKg <= 0) {
      return null;
    }

    let weeklyRateKg: number;
    if (goalType === 'lose') {
      weeklyRateKg = hasBodyFatData ? currentWeightKg * 0.0075 : 0.5;
    } else {
      weeklyRateKg = 0.25;
    }

    const weeksNeeded = Math.ceil(weightDeltaKg / Math.max(weeklyRateKg, 0.01));
    return addWeeks(new Date(), weeksNeeded);
  };

  const handleNext = () => {
    if (isLastStep) {
      handleComplete();
    } else {
      const nextStep = steps[currentStepIndex + 1];
      if (nextStep === 'target_date' && targetDate === null && !hasManuallySetTargetDate) {
        const estimated = calculateEstimatedTargetDate();
        if (estimated) {
          setTargetDate(estimated);
        }
      }

      setCurrentStepIndex((i) => i + 1);
    }
  };

  const handleBack = () => {
    if (isFirstStep) {
      onClose();
    } else {
      setCurrentStepIndex((i) => i - 1);
    }
  };

  const handleComplete = () => {
    const gType = goalType ?? 'maintain';
    const eatingPhase = EATING_PHASE_MAP[gType];

    const targetWeightKg = gType !== 'maintain' ? displayToKg(goalWeightDisplay, units) : null;

    const prefill: Partial<NutritionGoals> = {
      eatingPhase,
      targetWeight: targetWeightKg,
      targetDate: targetDate ? targetDate.getTime() : null,
    };

    onComplete(prefill);
  };

  const renderStepTitle = () => {
    if (currentStep === 'goal_weight') {
      return (
        <Text
          style={{
            fontSize: theme.typography.fontSize['2xl'],
            fontWeight: theme.typography.fontWeight.bold,
            ...displayFont,
            color: theme.colors.text.primary,
            marginBottom: 6,
            lineHeight: 36,
          }}
        >
          {t('goalsManagement.goalWizard.goalWeight.titleMain')}{' '}
          <Text style={{ color: theme.colors.accent.primary }}>
            {t('goalsManagement.goalWizard.goalWeight.titleAccent')}
          </Text>
        </Text>
      );
    }

    const stepMeta: Record<WizardStepKey, string> = {
      goal_type: t('goalsManagement.goalWizard.goalType.title'),
      goal_weight: '',
      target_date: t('goalsManagement.goalWizard.targetDate.title'),
    };

    return (
      <Text
        style={{
          fontSize: theme.typography.fontSize['2xl'],
          fontWeight: theme.typography.fontWeight.bold,
          ...displayFont,
          color: theme.colors.text.primary,
          marginBottom: 6,
        }}
      >
        {stepMeta[currentStep]}
      </Text>
    );
  };

  const stepSubtitles: Record<WizardStepKey, string> = {
    goal_type: t('goalsManagement.goalWizard.goalType.subtitle'),
    goal_weight: t('goalsManagement.goalWizard.goalWeight.subtitle'),
    target_date: t('goalsManagement.goalWizard.targetDate.subtitle'),
  };

  const renderGoalTypeStep = () => (
    <View style={{ gap: 12 }}>
      <GoalOptionCard
        index={0}
        selected={goalType === 'lose'}
        onPress={() => setGoalType('lose')}
        icon={
          <TrendingDown
            size={theme.iconSize.md}
            color={goalType === 'lose' ? theme.colors.accent.primary : theme.colors.text.secondary}
          />
        }
        title={t('goalsManagement.goalWizard.goalType.lose')}
        description={t('goalsManagement.goalWizard.goalType.loseDescription')}
      />
      <GoalOptionCard
        index={1}
        selected={goalType === 'maintain'}
        onPress={() => setGoalType('maintain')}
        icon={
          <Scale
            size={theme.iconSize.md}
            color={
              goalType === 'maintain' ? theme.colors.accent.primary : theme.colors.text.secondary
            }
          />
        }
        title={t('goalsManagement.goalWizard.goalType.maintain')}
        description={t('goalsManagement.goalWizard.goalType.maintainDescription')}
      />
      <GoalOptionCard
        index={2}
        selected={goalType === 'gain'}
        onPress={() => setGoalType('gain')}
        icon={
          <TrendingUp
            size={theme.iconSize.md}
            color={goalType === 'gain' ? theme.colors.accent.primary : theme.colors.text.secondary}
          />
        }
        title={t('goalsManagement.goalWizard.goalType.gain')}
        description={t('goalsManagement.goalWizard.goalType.gainDescription')}
      />
    </View>
  );

  const renderGoalWeightStep = () => {
    const currentWeightDisplay =
      currentWeightKg !== null ? Math.round(kgToDisplay(currentWeightKg, units) * 10) / 10 : null;

    const tipKey = getGoalWeightTipKey(goalType, units);

    return (
      <View style={{ gap: 16 }}>
        {currentWeightDisplay !== null ? (
          <SkinBox
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderRadius: 14,
              borderWidth: 1,
              borderColor: theme.colors.border.light,
              backgroundColor: theme.colors.background.card,
              paddingHorizontal: 18,
              paddingVertical: 14,
            }}
          >
            <Text
              style={{
                fontSize: theme.typography.fontSize.sm,
                color: theme.colors.text.secondary,
              }}
            >
              {t('goalsManagement.goalWizard.goalWeight.currentWeightLabel')}
            </Text>
            <Text
              style={{
                fontSize: theme.typography.fontSize.lg,
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.text.primary,
              }}
            >
              {currentWeightDisplay}{' '}
              <Text
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: theme.typography.fontWeight.normal,
                  color: theme.colors.text.secondary,
                }}
              >
                {weightUnit}
              </Text>
            </Text>
          </SkinBox>
        ) : null}

        <View
          style={
            isPlated(theme.skin)
              ? undefined
              : {
                  borderRadius: 16,
                  backgroundColor: theme.colors.background.card,
                  borderWidth: 1,
                  borderColor: theme.colors.border.light,
                  overflow: 'hidden',
                }
          }
        >
          <StepperInlineInput
            label={t('goalsManagement.goalWizard.goalWeight.label')}
            value={goalWeightDisplay}
            onIncrement={() =>
              setGoalWeightDisplay((v) =>
                clampBodyDisplay('weight', Math.round((v + 0.5) * 10) / 10, units)
              )
            }
            onDecrement={() =>
              setGoalWeightDisplay((v) =>
                clampBodyDisplay('weight', Math.round((v - 0.5) * 10) / 10, units)
              )
            }
            onChangeValue={(v) =>
              setGoalWeightDisplay(clampBodyDisplay('weight', Math.round(v * 10) / 10, units))
            }
            unit={weightUnit}
            step={0.5}
            maxFractionDigits={1}
          />
        </View>

        <SkinBox
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 12,
            borderRadius: 14,
            backgroundColor: theme.colors.background.card,
            borderWidth: 1,
            borderColor: theme.colors.border.light,
            paddingHorizontal: 14,
            paddingVertical: 14,
            marginTop: 4,
          }}
        >
          <View
            style={{
              borderRadius: 8,
              padding: 6,
              backgroundColor: theme.colors.tint.primary20,
              marginTop: 1,
            }}
          >
            <Lightbulb size={theme.iconSize.sm} color={theme.colors.accent.primary} />
          </View>
          <Text
            style={{
              flex: 1,
              fontSize: theme.typography.fontSize.sm,
              color: theme.colors.text.secondary,
              lineHeight: 20,
            }}
          >
            {t(tipKey)}
          </Text>
        </SkinBox>
      </View>
    );
  };

  const renderTargetDateStep = () => {
    const estimatedDate = calculateEstimatedTargetDate();
    const displayDate = targetDate ?? estimatedDate ?? addMonths(new Date(), 3);

    const getTargetDateWarning = () => {
      if (goalType !== 'lose' || currentWeightKg == null || targetDate == null) {
        return null;
      }

      const goalWeightKg = displayToKg(goalWeightDisplay, units);
      const weightToLoseKg = currentWeightKg - goalWeightKg;
      const daysToGoal = differenceInCalendarDays(targetDate, new Date());
      if (weightToLoseKg <= 0 || daysToGoal <= 0) {
        return null;
      }

      const weeklyLossKg = (weightToLoseKg * 7) / daysToGoal;
      const suggestedMaxWeeklyLossKg = currentWeightKg * 0.01;
      if (weeklyLossKg <= suggestedMaxWeeklyLossKg) {
        return null;
      }

      return {
        weeklyLossKg,
        suggestedMaxWeeklyLossKg,
        estimatedDate:
          estimatedDate?.toLocaleDateString(i18n.resolvedLanguage ?? i18n.language, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }) ?? null,
      };
    };

    const targetDateWarning = getTargetDateWarning();

    return (
      <View style={{ gap: 12 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 2,
          }}
        >
          <Text className="text-xs font-semibold text-text-secondary">
            {t('goalsManagement.goalWizard.targetDate.label')}
          </Text>
        </View>

        <DatePickerInput
          selectedDate={displayDate}
          onPress={() => setDatePickerVisible(true)}
          onClear={() => setTargetDate(null)}
          hideLabel
          variant="default"
          unset={targetDate === null}
          unsetPlaceholder={t('goalsManagement.goalWizard.targetDate.notSet')}
          dateDisplay="single-line"
          showClearButton
        />

        <DatePickerModal
          visible={datePickerVisible}
          onClose={() => setDatePickerVisible(false)}
          selectedDate={displayDate}
          onDateSelect={(date) => {
            setTargetDate(date);
            setHasManuallySetTargetDate(true);
            setDatePickerVisible(false);
          }}
          minYear={new Date().getFullYear()}
          maxYear={new Date().getFullYear() + 10}
          quickDates={[
            {
              label: t('common.oneMonthFromNow'),
              date: addMonths(new Date(), 1),
            },
            {
              label: t('common.monthsFromNow', { count: 3 }),
              date: addMonths(new Date(), 3),
            },
            {
              label: t('common.monthsFromNow', { count: 6 }),
              date: addMonths(new Date(), 6),
            },
          ]}
        />

        {targetDateWarning ? (
          <InfoCard
            variant="warning"
            icon={AlertTriangle}
            label={t('goalsManagement.goalWizard.targetDate.warningLabel')}
            message={t('goalsManagement.goalWizard.targetDate.warningMessage', {
              weeklyLoss: formatDecimal(kgToDisplay(targetDateWarning.weeklyLossKg, units), 2),
              suggestedMaxWeeklyLoss: formatDecimal(
                kgToDisplay(targetDateWarning.suggestedMaxWeeklyLossKg, units),
                2
              ),
              unit: weightUnit,
              estimatedDate:
                targetDateWarning.estimatedDate ??
                t('goalsManagement.goalWizard.targetDate.notSet'),
            })}
            expandable={false}
          />
        ) : null}
      </View>
    );
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 'goal_type':
        return renderGoalTypeStep();
      case 'goal_weight':
        return renderGoalWeightStep();
      case 'target_date':
        return renderTargetDateStep();
      default:
        return null;
    }
  };

  const footer = (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Button
        label={isFirstStep ? t('common.cancel') : t('goalsManagement.goalWizard.back')}
        variant="outline"
        size="md"
        width="flex-1"
        icon={isFirstStep ? undefined : ChevronLeft}
        iconPosition="left"
        onPress={handleBack}
      />
      <Button
        label={t('goalsManagement.goalWizard.next')}
        variant="gradientCta"
        size="md"
        width="flex-1"
        disabled={!canAdvance}
        onPress={handleNext}
      />
    </View>
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('goalsManagement.goalWizard.title')}
      scrollable={!isLoadingWeight}
      footer={footer}
    >
      {isLoadingWeight ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={theme.colors.accent.primary} />
        </View>
      ) : (
        <View style={{ padding: 20 }}>
          <View
            style={{
              height: plated ? 10 : 4,
              borderRadius: plated ? theme.borderRadius.tag : 2,
              backgroundColor: theme.colors.border.light,
              ...(plated ? { borderWidth: 2, borderColor: skin.tones.dark.outline } : null),
              marginBottom: 28,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                height: plated ? 6 : 4,
                borderRadius: plated ? 0 : 2,
                backgroundColor: plated ? skin.tones.pink.fill : theme.colors.accent.primary,
                width: `${progress * 100}%`,
              }}
            />
          </View>

          {plated ? (
            <SkinSurface
              tone="yellow"
              tier="slab"
              plate="sm"
              cutScale={0.45}
              style={{ alignSelf: 'flex-start', marginBottom: 12 }}
              faceStyle={{ paddingHorizontal: 12, paddingVertical: 6 }}
            >
              <Text style={[displayFont, { color: skin.tones.yellow.ink, fontSize: 14 }]}>
                {t('goalsManagement.goalWizard.step', {
                  current: currentStepIndex + 1,
                  total: steps.length,
                })}
              </Text>
            </SkinSurface>
          ) : (
            <Text
              style={{
                fontSize: theme.typography.fontSize.xs,
                fontWeight: theme.typography.fontWeight.bold,
                color: theme.colors.accent.primary,
                marginBottom: 10,
              }}
            >
              {t('goalsManagement.goalWizard.step', {
                current: currentStepIndex + 1,
                total: steps.length,
              })}
            </Text>
          )}

          {renderStepTitle()}

          <Text
            style={{
              fontSize: theme.typography.fontSize.sm,
              color: theme.colors.text.secondary,
              marginBottom: 32,
              lineHeight: 20,
            }}
          >
            {stepSubtitles[currentStep]}
          </Text>

          {renderStepContent()}
        </View>
      )}
    </FullScreenModal>
  );
}
