import { Dumbbell, Flame, Repeat2, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinBox } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import { Chip } from '@/components/theme/Chip';
import { IconButton } from '@/components/theme/IconButton';
import { NumericTextField } from '@/components/theme/NumericTextField';
import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { getDecimalSeparator, parseStrictLocalizedNumber } from '@/utils/localizedDecimalInput';
import { trainingRules } from '@/utils/rules/training';
import { layoutSetCardHeader } from '@/utils/setCardHeader';
import { isPlated, listCardTones, tiltFor } from '@/utils/skin';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import type { TemplateSetDetail } from '@/utils/workout';

export const SET_TYPE_KEYS = {
  normal: 'workouts.addExercise.setType.normal',
  warmup: 'workouts.addExercise.setType.warmup',
  drop_set: 'workouts.addExercise.setType.drop_set',
} as const;

export const SET_TYPE_ICONS = { normal: Dumbbell, warmup: Flame, drop_set: Repeat2 } as const;

const STICKER_SIZE = 36;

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
  const { width: cardWidth, fontScale, onLayout } = useMeasuredWidth();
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
    const { skin, spacing, typography } = theme;
    const { controlsBeside, showSticker } = layoutSetCardHeader({
      title: name,
      typeLabels: Object.values(SET_TYPE_KEYS).map((key) => t(key)),
      cardWidth,
      fontScale,
      titleSize: typography.fontSize.base,
      labelSize: typography.fontSize.sm,
      chromeWidth:
        skin.plateOffset.md +
        skin.plateOffset.sm +
        4 * skin.outline.regular +
        4 * spacing.padding.md +
        3 * spacing.gap.sm +
        theme.size['12'],
      stickerWidth: STICKER_SIZE + skin.plateOffset.sm + spacing.gap.sm,
    });

    return (
      <View onLayout={onLayout}>
        <PlatedBandCard
          {...listCardTones(index)}
          leading={
            showSticker ? (
              <Sticker size={STICKER_SIZE} tilt={tiltFor(index)} tone="paper">
                {(ink) => <TypeIcon color={ink} size={theme.iconSize.md} />}
              </Sticker>
            ) : null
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
          trailingStaysBeside={controlsBeside}
        >
          <View className="p-3">{fields}</View>
        </PlatedBandCard>
      </View>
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
