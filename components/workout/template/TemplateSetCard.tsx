import { Dumbbell, Flame, Repeat2, Trash2 } from 'lucide-react-native';
import { Chip } from 'platework/src/components/Chip';
import { IconButton } from 'platework/src/components/IconButton';
import { NumericTextField } from 'platework/src/components/NumericTextField';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { PlatedBandCard } from 'platework/src/skin/PlatedBandCard';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated, listCardTones, tiltFor } from 'platework/src/theme/skin';
import {
  getDecimalSeparator,
  parseStrictLocalizedNumber,
} from 'platework/src/utils/localizedDecimalInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { trainingRules } from '@/utils/rules/training';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import type { TemplateSetDetail } from '@/utils/workout';

export const SET_TYPE_KEYS = {
  normal: 'workouts.addExercise.setType.normal',
  warmup: 'workouts.addExercise.setType.warmup',
  drop_set: 'workouts.addExercise.setType.drop_set',
} as const;

export const SET_TYPE_ICONS = { normal: Dumbbell, warmup: Flame, drop_set: Repeat2 } as const;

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
  const cramped = useIsCramped();
  const setType = set.setType === 'warmup' || set.setType === 'drop_set' ? set.setType : 'normal';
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

  const removeLabel = fieldLabel(t('createWorkout.editExercise.removeSet'));

  const fields = (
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
  );

  if (isPlated(theme.skin)) {
    const index = number - 1;
    const TypeIcon = SET_TYPE_ICONS[setType];

    return (
      <PlatedBandCard
        {...listCardTones(index)}
        leading={
          cramped ? null : (
            <Sticker size={36} tilt={tiltFor(index)} tone="paper">
              {(ink) => <TypeIcon color={ink} size={theme.iconSize.md} />}
            </Sticker>
          )
        }
        title={name}
        trailing={
          <View className="flex-row items-center gap-2">
            <Chip
              label={t(SET_TYPE_KEYS[setType])}
              onPress={onPressType}
              platedTone="paper"
              role="button"
            />
            <IconButton
              accessibilityLabel={removeLabel}
              disabled={!canRemove}
              icon={Trash2}
              onPress={onRemove}
              size="lg"
              variant="media"
            />
          </View>
        }
        trailingWraps="whenNeeded"
      >
        <View className="p-3">{fields}</View>
      </PlatedBandCard>
    );
  }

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
        <Chip label={t(SET_TYPE_KEYS[setType])} onPress={onPressType} role="button" />
        <IconButton
          accessibilityLabel={removeLabel}
          disabled={!canRemove}
          icon={Trash2}
          onPress={onRemove}
          size="sm"
        />
      </View>
      {fields}
    </SkinBox>
  );
}
