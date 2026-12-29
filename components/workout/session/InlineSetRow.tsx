import { Check, SkipForward } from 'lucide-react-native';
import { NumericTextField } from 'platework/src/components/NumericTextField';
import { TextButton } from 'platework/src/components/TextButton';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { PlatedKey } from 'platework/src/skin/PlatedKey';
import { isPlated } from 'platework/src/theme/skin';
import { Fragment, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import type { Units } from '@/constants/settings';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { adjustedFields } from '@/utils/setAdjustment';
import { isPerformedWorkoutSet } from '@/utils/workoutSetCompletion';

import { RirQuickPick } from './RirQuickPick';
import type { SessionSetRowModel } from './sessionModel';
import { draftFromPrevious, type SetDraftField } from './setDraft';
import {
  entryLineColumns,
  isCompactSetTable,
  SET_TABLE_COLUMNS,
  type SetTableColumn,
} from './setTableLayout';

function useCompactSetTable() {
  const { width, fontScale } = useWindowDimensions();
  return isCompactSetTable(width, fontScale);
}

export function SetTableHeader({ weightUnit }: { weightUnit: string }) {
  const { t } = useTranslation();
  const compact = useCompactSetTable();
  const label = 'text-xs font-medium text-text-tertiary';
  const cells: Record<SetTableColumn, ReactNode> = {
    set: (
      <Text className={label} style={{ width: SET_TABLE_COLUMNS.set, textAlign: 'center' }}>
        {t('trainingFlow.columns.set')}
      </Text>
    ),
    previous: <Text className={`${label} flex-1`}>{t('trainingFlow.columns.previous')}</Text>,
    spacer: <View className="flex-1" />,
    weight: (
      <Text className={label} style={{ width: SET_TABLE_COLUMNS.weight, textAlign: 'center' }}>
        {weightUnit}
      </Text>
    ),
    reps: (
      <Text className={label} style={{ width: SET_TABLE_COLUMNS.reps, textAlign: 'center' }}>
        {t('trainingFlow.columns.reps')}
      </Text>
    ),
    check: <View style={{ width: SET_TABLE_COLUMNS.check }} />,
  };
  return (
    <View className="flex-row items-center gap-2 px-1" accessibilityElementsHidden>
      {entryLineColumns(compact).map((column) => (
        <Fragment key={column}>{cells[column]}</Fragment>
      ))}
    </View>
  );
}

export function InlineSetRow({
  row,
  draft,
  values,
  units,
  isCurrent,
  busy,
  invalidField,
  onEdit,
  onComplete,
  onSkip,
  onDetails,
}: {
  row: SessionSetRowModel;
  draft?: Partial<SessionDraft>;
  values: SessionDraft;
  units: Units;
  isCurrent: boolean;
  busy: boolean;
  invalidField?: SetDraftField | null;
  onEdit: (patch: Partial<SessionDraft>) => void;
  onComplete: () => void;
  onSkip: () => void;
  onDetails: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const plated = isPlated(skin);
  const { locale, formatInteger } = useFormatAppNumber();
  const compact = useCompactSetTable();
  const { set, workingNumber, prescription } = row;
  const done = isPerformedWorkoutSet(set);
  const skipped = set.completionStatus === 'skipped';
  const appAdjusted = adjustedFields(set.adjustment);
  const editable = !done && !skipped;
  const marked = (field: 'weight' | 'reps') =>
    !done && draft?.[field] === undefined && appAdjusted[field];
  const previous = prescription?.previous;
  let checkLabel = t('trainingFlow.complete');
  if (done) {
    checkLabel = t('trainingFlow.reopen');
  } else if (skipped) {
    checkLabel = t('trainingFlow.unskip');
  }

  const setLabel =
    workingNumber == null
      ? t('trainingFlow.warmupShort')
      : formatInteger(workingNumber, { useGrouping: false });
  const setName =
    workingNumber == null
      ? t('workoutSession.warmup.badge')
      : t('trainingFlow.setLabel', { number: formatInteger(workingNumber) });

  let surface = 'border-transparent';
  if (done) {
    surface = 'border-transparent bg-tint-primary';
  } else if (isCurrent) {
    surface = 'border-accent-primary bg-bg-primary';
  }

  const input = (field: 'weight' | 'reps', label: string, width: number) => (
    <NumericTextField
      size="cell"
      width={width}
      accessibilityLabel={`${setName}, ${label}`}
      accessibilityHint={marked(field) ? t('trainingFlow.adjustedHint') : undefined}
      testID={`set-${set.id}-${field}`}
      value={skipped ? '' : (values[field] ?? '')}
      placeholder={skipped ? '–' : undefined}
      editable={editable}
      onChangeText={(text) => onEdit({ [field]: text })}
      integer={field === 'reps'}
      marked={marked(field)}
      invalid={invalidField === field}
      surface={!done}
    />
  );

  const previousCell =
    previous && editable ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${setName}, ${t('trainingFlow.usePrevious')}`}
        onPress={() => onEdit(draftFromPrevious(values, previous, units, locale))}
        className="min-w-0 flex-1 justify-center"
        style={{ minHeight: 44 }}
        testID={`set-${set.id}-previous`}
      >
        <Text className="text-sm tabular-nums text-text-secondary">
          {`${compact ? t('trainingFlow.columns.previous') + ': ' : ''}${formatDisplayWeightKg(locale, units, previous.weightKg)} × ${formatInteger(previous.reps, { useGrouping: false })}`}
        </Text>
      </Pressable>
    ) : (
      <Text className="min-w-0 flex-1 text-sm text-text-secondary">
        {previous
          ? `${formatDisplayWeightKg(locale, units, previous.weightKg)} × ${formatInteger(previous.reps, { useGrouping: false })}`
          : '–'}
      </Text>
    );

  const checkButton = plated ? (
    <PlatedKey
      face={40}
      tone={done ? 'primary' : skipped ? 'dark' : isCurrent ? 'yellow' : 'dark'}
      radius={theme.borderRadius.tag}
      accessibilityLabel={checkLabel}
      accessibilityState={{ disabled: busy, checked: done }}
      busy={busy}
      onPress={onComplete}
      testID={`set-${set.id}-complete`}
      style={{ width: SET_TABLE_COLUMNS.check, alignItems: 'center', opacity: busy ? 0.5 : 1 }}
    >
      {(ink) =>
        skipped ? (
          <SkipForward size={theme.iconSize.md} color={ink} />
        ) : (
          <Check size={theme.iconSize.md} strokeWidth={3} color={ink} />
        )
      }
    </PlatedKey>
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={checkLabel}
      accessibilityState={{ disabled: busy, checked: done }}
      disabled={busy}
      onPress={onComplete}
      testID={`set-${set.id}-complete`}
      className={`items-center justify-center rounded-control ${done ? 'bg-accent-primary' : 'border border-border-default bg-bg-cardElevated'}`}
      style={{ width: SET_TABLE_COLUMNS.check, height: 44 }}
    >
      {skipped ? (
        <SkipForward size={theme.iconSize.md} color={theme.colors.text.tertiary} />
      ) : (
        <Check
          size={theme.iconSize.md}
          strokeWidth={3}
          color={done ? theme.colors.text.onAccent : theme.colors.text.tertiary}
        />
      )}
    </Pressable>
  );

  const entryCells: Record<Exclude<SetTableColumn, 'set'>, ReactNode> = {
    previous: previousCell,
    spacer: <View className="flex-1" />,
    weight: input('weight', t('workoutSession.weight'), SET_TABLE_COLUMNS.weight),
    reps: input('reps', t('workoutSession.reps'), SET_TABLE_COLUMNS.reps),
    check: checkButton,
  };

  return (
    <View
      className={`rounded-control border px-1 py-1 ${surface}`}
      style={
        plated && isCurrent && editable
          ? { borderColor: skin.tones.yellow.fill, borderWidth: skin.outline.regular }
          : undefined
      }
      testID={`set-${set.id}`}
    >
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${setName}, ${t('trainingFlow.details')}`}
          onPress={onDetails}
          className="items-center justify-center rounded-control"
          style={{ width: SET_TABLE_COLUMNS.set, height: 44 }}
          hitSlop={{ left: 6, right: 6 }}
        >
          <Text
            className={`text-base font-semibold tabular-nums ${workingNumber == null ? 'text-text-secondary' : 'text-text-primary'}`}
            style={displayFont}
          >
            {setLabel}
          </Text>
          {values.rir?.trim() ? (
            <Text className="text-xs font-semibold text-text-tertiary">
              {t('trainingFlow.rir', { value: values.rir })}
            </Text>
          ) : null}
        </Pressable>
        {entryLineColumns(compact)
          .filter((column) => column !== 'set')
          .map((column) => (
            <Fragment key={column}>{entryCells[column]}</Fragment>
          ))}
      </View>
      {compact ? <View className="flex-row items-center gap-2">{previousCell}</View> : null}
      {set.setNote ? (
        <Pressable accessibilityRole="button" onPress={onDetails} className="px-2 py-2">
          <Text className="text-sm text-text-secondary">{set.setNote}</Text>
        </Pressable>
      ) : null}
      {isCurrent && editable ? (
        <View className="gap-1 px-1 pb-2 pt-1">
          <RirQuickPick
            value={values.rir}
            onChange={(rir) => onEdit({ rir })}
            testID={`set-${set.id}-rir-quick`}
          />
          <TextButton
            label={t('trainingFlow.skipSet')}
            tone="muted"
            disabled={busy}
            onPress={onSkip}
            testID={`set-${set.id}-skip`}
          />
        </View>
      ) : null}
    </View>
  );
}
