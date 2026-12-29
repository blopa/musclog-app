import type { TFunction } from 'i18next';
import { Check, TrendingUp } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ListRow } from 'platework/src/components/ListRow';
import { StepperInlineInput } from 'platework/src/components/StepperInlineInput';
import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import {
  defaultProgressionRule,
  type FieldBounds,
  type PercentageRule,
  PROGRESSION_RULE_BOUNDS,
  PROGRESSION_RULE_TYPES,
  type ProgressionRule,
  type ProgressionRuleType,
} from '@/utils/progressionRuleSchema';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

import { PROGRESSION_METHOD_KEYS } from './session/sessionModel';

type MethodType = ProgressionRuleType | 'automatic';

const METHOD_DESCRIPTION_KEYS = {
  automatic: 'progression.descriptions.automatic',
  double_progression: 'progression.descriptions.double_progression',
  linear: 'progression.descriptions.linear',
  top_set_backoff: 'progression.descriptions.top_set_backoff',
  percentage: 'progression.descriptions.percentage',
} as const satisfies Record<MethodType, string>;

const FIELD_LABEL_KEYS = {
  repMin: 'progression.fields.repMin',
  repMax: 'progression.fields.repMax',
  reps: 'progression.fields.reps',
  failuresBeforeDeload: 'progression.fields.failuresBeforeDeload',
  deloadPercent: 'progression.fields.deloadPercent',
  backoffPercent: 'progression.fields.backoffPercent',
  backoffReps: 'progression.fields.backoffReps',
  percentOfTrainingMax: 'progression.fields.percentOfTrainingMax',
  trainingMaxPercent: 'progression.fields.trainingMaxPercent',
  failuresBeforeReset: 'progression.fields.failuresBeforeReset',
  resetPercent: 'progression.fields.resetPercent',
  trainingMaxKg: 'progression.fields.trainingMaxKg',
} as const satisfies Record<
  { [T in ProgressionRuleType]: keyof (typeof PROGRESSION_RULE_BOUNDS)[T] }[ProgressionRuleType],
  string
>;

const freshRule = (type: ProgressionRuleType): ProgressionRule => ({
  ...defaultProgressionRule(type),
  resetAt: Date.now(),
});

const resetTrainingMax = (rule: PercentageRule): ProgressionRule => ({
  ...rule,
  resetAt: Date.now(),
  trainingMaxKg: undefined,
});

export function progressionRuleSummary(
  t: TFunction,
  rule: ProgressionRule | null | undefined,
  formatInteger: (value: number) => string
): string {
  const method = t(PROGRESSION_METHOD_KEYS[rule?.type ?? 'automatic']);
  if (rule && 'repMin' in rule) {
    return t('common.joinDot', {
      first: method,
      second: `${formatInteger(rule.repMin)}\u2060–\u2060${formatInteger(rule.repMax)}`,
    });
  }

  if (rule?.type === 'linear' || rule?.type === 'percentage') {
    return t('common.joinDot', {
      first: method,
      second: t('progression.repsShort', { reps: formatInteger(rule.reps) }),
    });
  }

  return method;
}

export function ProgressionRuleFields({
  value,
  onChange,
  units: explicitUnits,
  plannedWeightKg,
}: {
  value?: ProgressionRule | null;
  onChange: (rule: ProgressionRule | null) => void;
  units?: Units;
  plannedWeightKg?: number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units: accountUnits } = useSettings();
  const units = explicitUnits ?? accountUnits;
  const selected: MethodType = value?.type ?? 'automatic';

  const changeField = (field: string, n: number, bounds: FieldBounds) => {
    if (!value) {
      return;
    }

    const rule = { ...value, [field]: Math.min(bounds.max, Math.max(bounds.min, n)) };
    if ('repMin' in rule && rule.repMin > rule.repMax) {
      if (field === 'repMin') {
        rule.repMax = rule.repMin;
      } else {
        rule.repMin = rule.repMax;
      }
    }

    onChange(rule);
  };

  const choose = (type: MethodType) => {
    if (type === 'automatic') {
      onChange(null);
      return;
    }

    if (value?.type === type) {
      return;
    }

    onChange(freshRule(type));
  };

  const suggestedTrainingMax = () => {
    if (value?.type !== 'percentage' || !plannedWeightKg) {
      return 100;
    }

    const fromPlan = plannedWeightKg / (value.percentOfTrainingMax / 100);
    return Math.max(1, Math.round(fromPlan / 2.5) * 2.5);
  };

  const fields = value
    ? Object.entries(PROGRESSION_RULE_BOUNDS[value.type]).map(([field, bounds]) => {
        if (
          field === 'trainingMaxKg' &&
          value.type === 'percentage' &&
          value.trainingMaxKg == null
        ) {
          return (
            <SkinBox nested key={field} className="gap-2 rounded-control bg-bg-tint p-3">
              <Text className="text-sm text-text-secondary">{t('progression.tmEstimated')}</Text>
              <Button
                label={t('progression.enterTm')}
                variant="outline"
                size="sm"
                onPress={() => onChange({ ...value, trainingMaxKg: suggestedTrainingMax() })}
              />
            </SkinBox>
          );
        }

        const stored = (value as unknown as Record<string, number>)[field];
        const isWeight = field === 'trainingMaxKg';
        const number = isWeight ? kgToDisplay(stored, units) : stored;
        const step = isWeight ? kgToDisplay(bounds.step, units) : bounds.step;
        const update = (n: number) =>
          changeField(field, isWeight ? displayToKg(n, units) : n, bounds);
        return (
          <StepperInlineInput
            key={field}
            label={t(FIELD_LABEL_KEYS[field as keyof typeof FIELD_LABEL_KEYS])}
            unit={isWeight ? t(getWeightUnitI18nKey(units)) : undefined}
            value={number}
            step={step}
            maxFractionDigits={bounds.step % 1 || isWeight ? 1 : 0}
            onChangeValue={update}
            onIncrement={() => update(number + step)}
            onDecrement={() => update(number - step)}
          />
        );
      })
    : null;

  return (
    <View className="gap-2">
      {(['automatic', ...PROGRESSION_RULE_TYPES] as const).map((type) => {
        const isSelected = type === selected;
        return (
          <SkinBox
            key={type}
            className={`overflow-hidden rounded-control border ${isSelected ? 'border-accent-primary bg-tint-primary' : 'border-border-light bg-bg-card'}`}
          >
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              onPress={() => choose(type)}
              className="min-h-14 flex-row items-center gap-3 px-3 py-3"
            >
              <View
                className={`h-6 w-6 items-center justify-center rounded-full border-2 ${isSelected ? 'border-accent-primary bg-accent-primary' : 'border-border-default'}`}
              >
                {isSelected ? (
                  <Check size={14} strokeWidth={3} color={theme.colors.text.onAccent} />
                ) : null}
              </View>
              <View className="min-w-0 flex-1">
                <Text className="text-base font-semibold text-text-primary">
                  {t(PROGRESSION_METHOD_KEYS[type])}
                </Text>
                <Text className="text-sm text-text-secondary">
                  {t(METHOD_DESCRIPTION_KEYS[type])}
                </Text>
              </View>
            </Pressable>
            {isSelected && fields ? <View className="gap-3 px-3 pb-3">{fields}</View> : null}
          </SkinBox>
        );
      })}
      {value?.type === 'percentage' && value.trainingMaxKg != null ? (
        <TextButton
          label={t('progression.resetTm')}
          onPress={() => onChange(resetTrainingMax(value))}
        />
      ) : null}
      <Text className="pt-1 text-xs text-text-tertiary">{t('progression.editorHint')}</Text>
    </View>
  );
}

export function ProgressionRuleRow({
  value,
  onPress,
}: {
  value?: ProgressionRule | null;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  return (
    <ListRow
      icon={TrendingUp}
      overline={t('progression.method')}
      title={progressionRuleSummary(t, value, (n) => formatInteger(n, { useGrouping: false }))}
      onPress={onPress}
      testID="progression-rule-editor"
    />
  );
}

export function ProgressionRuleSheet({
  exerciseName,
  value,
  onChange,
  onClose,
  units,
  plannedWeightKg,
}: {
  exerciseName?: string;
  value?: ProgressionRule | null;
  onChange: (rule: ProgressionRule | null) => void;
  onClose: () => void;
  units?: Units;
  plannedWeightKg?: number;
}) {
  const { t } = useTranslation();
  return (
    <BottomPopUp
      visible
      onClose={onClose}
      title={t('progression.method')}
      subtitle={exerciseName}
      footer={<Button label={t('trainingFlow.done')} width="full" onPress={onClose} />}
    >
      <View className="pb-4">
        <ProgressionRuleFields
          value={value}
          onChange={onChange}
          units={units}
          plannedWeightKg={plannedWeightKg}
        />
      </View>
    </BottomPopUp>
  );
}
