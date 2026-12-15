import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { type StyleProp, Text, type TextStyle, View, type ViewStyle } from 'react-native';

import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import { isPlated, type PlatedSkin } from '@/utils/skin';

export type SetData = Pick<WorkoutLogSet, 'weight' | 'reps' | 'partials'> & {
  setNumber: number;
  setNote?: string;
  isCurrent?: boolean;
  isSkipped?: boolean;
  isWarmup?: boolean;
};

const WEIGHT_COLUMN_FLEX = 1.3;
const PARTIALS_COLUMN_FLEX = 0.95;

type SetColumnsProps = {
  indexClass: string;
  index: ReactNode;
  weight: ReactNode;
  reps: ReactNode;
  partials: ReactNode | null;
};

function SetColumns({ indexClass, index, weight, reps, partials }: SetColumnsProps) {
  return (
    <>
      <View className={`items-center ${indexClass}`}>{index}</View>
      <View className="min-w-0 items-center px-0.5" style={{ flex: WEIGHT_COLUMN_FLEX }}>
        {weight}
      </View>
      <View className="min-w-0 flex-1 items-center px-0.5">{reps}</View>
      {partials ? (
        <View className="min-w-0 items-center px-0.5" style={{ flex: PARTIALS_COLUMN_FLEX }}>
          {partials}
        </View>
      ) : null}
    </>
  );
}

export function SetTableHeader({ isPreview = false }: { isPreview?: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { skin } = theme;
  const plated = isPlated(skin);
  const textClass = `text-center text-xs font-semibold ${plated ? 'text-text-primary' : 'text-text-secondary'}`;
  const label = (text: string) => <Text className={textClass}>{text}</Text>;

  return (
    <View
      className="flex-row px-2 py-2"
      style={
        plated
          ? { borderBottomColor: skin.tones.dark.outline, borderBottomWidth: skin.outline.regular }
          : {
              backgroundColor: theme.colors.background.ink3,
              borderBottomColor: theme.colors.border.light,
              borderBottomWidth: theme.borderWidth.thin,
            }
      }
    >
      <SetColumns
        indexClass={plated ? 'w-8' : 'w-6'}
        index={label('#')}
        weight={label(t('workoutSession.weight'))}
        reps={label(t('workoutSession.reps'))}
        partials={isPreview ? null : label(t('workoutSession.partials'))}
      />
    </View>
  );
}

type SetRowLook = {
  rowStyle: ViewStyle;
  indexClass: string;
  badgeClass: string;
  badgeStyle: ViewStyle;
  badgeInk: string;
  weightClass: string;
  repsClass: string;
  partialsClass: string;
  valueStyle: StyleProp<TextStyle>;
  partialsStyle: StyleProp<TextStyle>;
};

type SetState = {
  isCramped: boolean;
  isHighlighted: boolean;
  isSkipped: boolean;
  isWarmup: boolean;
  hasPartials: boolean;
};

function platedLook(
  theme: Theme,
  skin: PlatedSkin,
  displayFont: StyleProp<TextStyle>,
  { isCramped, isHighlighted, isSkipped, isWarmup }: SetState
): SetRowLook {
  const sticker = isHighlighted ? skin.tones.yellow : null;
  const badge = skin.tones[isWarmup ? 'orange' : 'paper'];
  const restingColor = isSkipped ? theme.colors.text.tertiary : theme.colors.text.primary;
  const valueStyle = [{ color: sticker?.ink ?? restingColor }, displayFont];

  return {
    rowStyle: {
      backgroundColor: sticker?.fill,
      borderColor: sticker?.outline ?? 'transparent',
      borderRadius: theme.borderRadius.tag,
      borderWidth: skin.outline.regular,
    },
    indexClass: 'w-8',
    badgeClass: 'h-6 w-6',
    badgeStyle: {
      backgroundColor: badge.fill,
      borderColor: badge.outline,
      borderRadius: theme.borderRadius.tag,
      borderWidth: skin.outline.regular,
    },
    badgeInk: badge.ink,
    weightClass: `${isCramped ? 'text-sm' : 'text-base'} pr-1 tabular-nums`,
    repsClass: 'pr-1 text-base tabular-nums',
    partialsClass: 'pr-1 text-sm tabular-nums',
    valueStyle,
    partialsStyle: valueStyle,
  };
}

function flatLook(
  theme: Theme,
  { isCramped, isHighlighted, isSkipped, hasPartials }: SetState
): SetRowLook {
  let valueColor = theme.colors.text.secondary;
  if (isSkipped) {
    valueColor = theme.colors.text.tertiary;
  } else if (isHighlighted) {
    valueColor = theme.colors.text.primary;
  }

  const marksPartials = hasPartials && !isSkipped;

  return {
    rowStyle: {
      paddingVertical: theme.spacing.padding['1half'],
      borderRadius: theme.borderRadius.sm,
      backgroundColor: isHighlighted ? theme.colors.accent.primary10 : 'transparent',
      borderWidth: isHighlighted ? theme.borderWidth.thin : 0,
      borderColor: isHighlighted ? theme.colors.accent.primary20 : 'transparent',
    },
    indexClass: 'w-6',
    badgeClass: 'h-5 w-5 rounded-full',
    badgeStyle: {
      backgroundColor: isHighlighted ? theme.colors.accent.primary : theme.colors.background.tint,
    },
    badgeInk: isHighlighted ? theme.colors.text.onAccent : theme.colors.text.secondary,
    weightClass: `${isCramped ? 'text-sm' : 'text-base'} font-semibold tabular-nums`,
    repsClass: 'text-base font-semibold tabular-nums',
    partialsClass: 'text-sm tabular-nums',
    valueStyle: { color: valueColor },
    partialsStyle: {
      color: marksPartials ? theme.colors.accent.primary : theme.colors.text.tertiary,
      fontWeight: marksPartials
        ? theme.typography.fontWeight.bold
        : theme.typography.fontWeight.normal,
    },
  };
}

type SetRowProps = {
  set: SetData;
  isPreview?: boolean;
  weightUnitSuffix?: string;
};

export function SetRow({ set, isPreview = false, weightUnitSuffix = '' }: SetRowProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const isCramped = useIsCramped();
  const isSkipped = set.isSkipped ?? false;
  const partials = set.partials ?? 0;
  const state: SetState = {
    isCramped,
    isHighlighted: (set.isCurrent ?? false) && !isSkipped,
    isSkipped,
    isWarmup: set.isWarmup ?? false,
    hasPartials: partials > 0,
  };
  const look = isPlated(theme.skin)
    ? platedLook(theme, theme.skin, displayFont, state)
    : flatLook(theme, state);
  const struck = { textDecorationLine: isSkipped ? ('line-through' as const) : ('none' as const) };

  return (
    <View>
      <View
        className="flex-row items-center py-1.5"
        style={[look.rowStyle, { opacity: isSkipped ? 0.7 : 1 }]}
      >
        <SetColumns
          indexClass={look.indexClass}
          index={
            <View
              className={`items-center justify-center ${look.badgeClass}`}
              style={look.badgeStyle}
            >
              <Text className="text-xs font-semibold" style={[{ color: look.badgeInk }, struck]}>
                {set.isWarmup ? 'W' : set.setNumber}
              </Text>
            </View>
          }
          weight={
            <Text className={look.weightClass} style={[look.valueStyle, struck]}>
              {set.weight}
              {weightUnitSuffix}
            </Text>
          }
          reps={
            <Text className={look.repsClass} style={[look.valueStyle, struck]}>
              {set.reps}
            </Text>
          }
          partials={
            isPreview ? null : (
              <Text className={look.partialsClass} style={[look.partialsStyle, struck]}>
                {partials > 0 ? `+${partials}` : '-'}
              </Text>
            )
          }
        />
      </View>
      {set.setNote ? (
        <Text className="px-2 py-1 text-sm text-text-secondary">{set.setNote}</Text>
      ) : null}
    </View>
  );
}
