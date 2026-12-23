import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { Chip } from '@/components/theme/Chip';
import { IconButton } from '@/components/theme/IconButton';
import { NumericTextField } from '@/components/theme/NumericTextField';
import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { getDecimalSeparator, parseStrictLocalizedNumber } from '@/utils/localizedDecimalInput';
import { trainingRules } from '@/utils/rules/training';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import type { TemplateSetDetail } from '@/utils/workout';

export const SET_TYPE_KEYS = {
  normal: 'workouts.addExercise.setType.normal',
  warmup: 'workouts.addExercise.setType.warmup',
  drop_set: 'workouts.addExercise.setType.drop_set',
} as const;

export function setTypeKey(setType: string | undefined) {
  return SET_TYPE_KEYS[setType === 'warmup' || setType === 'drop_set' ? setType : 'normal'];
}

function SetNumberField({
  label,
  caption,
  value,
  min,
  integer,
  onChange,
}: {
  label: string;
  caption: string;
  value: number;
  min: number;
  integer: boolean;
  onChange: (value: number) => void;
}) {
  const theme = useTheme();
  const { locale } = useFormatAppNumber();
  const separator = getDecimalSeparator(locale);
  const [draft, setDraft] = useState<string | null>(null);

  const parse = (text: string) => {
    const parsed = parseStrictLocalizedNumber(text, separator);
    const usable = parsed !== null && parsed >= min && (!integer || Number.isInteger(parsed));

    return usable ? parsed : null;
  };

  const shown = String(Math.round(value * 100) / 100).replace('.', separator);

  const isInvalid = draft !== null && parse(draft) === null;

  return (
    <View className="min-w-0 flex-1 gap-1">
      <Text className="text-center text-xs" style={{ color: theme.colors.text.secondary }}>
        {caption}
      </Text>
      <NumericTextField
        accessibilityLabel={label}
        integer={integer}
        invalid={isInvalid}
        onBlur={() => setDraft(null)}
        onChangeText={(text) => {
          setDraft(text);
          const parsed = parse(text);
          if (parsed !== null) {
            onChange(parsed);
          }
        }}
        size="cell"
        value={draft ?? shown}
      />
    </View>
  );
}

export function TemplateSetCard({
  number,
  set,
  units,
  showLoad,
  canRemove,
  onChange,
  onPressType,
  onRemove,
}: {
  number: number;
  set: TemplateSetDetail;
  units: Units;
  showLoad: boolean;
  canRemove: boolean;
  onChange: (patch: Partial<TemplateSetDetail>) => void;
  onPressType: () => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const name = t('createWorkout.editExercise.setNumber', { number: formatInteger(number) });
  const fieldLabel = (caption: string) => t('common.joinDot', { first: name, second: caption });
  const reps = t('workouts.addExercise.reps');
  const weight = t('common.joinDot', {
    first: t('workouts.addExercise.weight'),
    second: getWeightUnit(units),
  });
  const rest = t('common.joinDot', {
    first: t('workouts.addExercise.restTime'),
    second: t('workouts.addExercise.seconds'),
  });

  return (
    <SkinBox
      className="gap-3 rounded-card border border-border-light p-3"
      style={{ backgroundColor: theme.colors.background.card }}
    >
      <View className="flex-row flex-wrap items-center gap-2">
        <Text
          className="min-w-0 flex-1 text-sm font-semibold"
          style={{ color: theme.colors.text.primary }}
        >
          {name}
        </Text>
        <Chip label={t(setTypeKey(set.setType))} onPress={onPressType} role="button" />
        <IconButton
          accessibilityLabel={fieldLabel(t('createWorkout.editExercise.removeSet'))}
          disabled={!canRemove}
          icon={Trash2}
          onPress={onRemove}
          size="sm"
        />
      </View>
      <View className="flex-row items-end gap-2">
        <SetNumberField
          caption={reps}
          integer
          label={fieldLabel(reps)}
          min={1}
          onChange={(value) => onChange({ reps: value })}
          value={set.reps}
        />
        {showLoad ? (
          <SetNumberField
            caption={weight}
            integer={false}
            label={fieldLabel(weight)}
            min={0}
            onChange={(value) => onChange({ weight: displayToKg(value, units) })}
            value={kgToDisplay(set.weight, units)}
          />
        ) : null}
        <SetNumberField
          caption={rest}
          integer
          label={fieldLabel(rest)}
          min={0}
          onChange={(value) => onChange({ restTimeAfter: value })}
          value={set.restTimeAfter ?? trainingRules.templateSetDefaults.restSeconds}
        />
      </View>
    </SkinBox>
  );
}
