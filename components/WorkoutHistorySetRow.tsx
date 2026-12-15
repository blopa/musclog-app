import { Text, View } from 'react-native';

import WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type PlatedSkin } from '@/utils/skin';

export type SetData = Pick<WorkoutLogSet, 'weight' | 'reps' | 'partials'> & {
  setNumber: number;
  setNote?: string;
  isCurrent?: boolean;
  isSkipped?: boolean;
  isWarmup?: boolean;
};

export const WEIGHT_COLUMN_FLEX = 1.3;
export const PARTIALS_COLUMN_FLEX = 0.95;

type SetRowProps = {
  set: SetData;
  isLast: boolean;
  isPreview?: boolean;
  weightUnitSuffix?: string;
};

export function SetRow(props: SetRowProps) {
  const { skin } = useTheme();

  return isPlated(skin) ? <PlatedSetRow {...props} skin={skin} /> : <FlatSetRow {...props} />;
}

function PlatedSetRow({
  set,
  isPreview = false,
  weightUnitSuffix,
  skin,
}: SetRowProps & { skin: PlatedSkin }) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const isCramped = useIsCramped();
  const isSkipped = set.isSkipped ?? false;
  const sticker = set.isCurrent && !isSkipped ? skin.tones.yellow : null;
  const badge = skin.tones[set.isWarmup ? 'orange' : 'paper'];
  const restingColor = isSkipped ? theme.colors.text.tertiary : theme.colors.text.primary;
  const valueColor = sticker?.ink ?? restingColor;
  const textDecorationLine = isSkipped ? ('line-through' as const) : ('none' as const);
  const valueStyle = [{ color: valueColor, textDecorationLine }, displayFont];
  const partials = set.partials ?? 0;

  return (
    <View>
      <View
        className="flex-row items-center py-1.5"
        style={{
          backgroundColor: sticker?.fill,
          borderColor: sticker?.outline ?? 'transparent',
          borderRadius: theme.borderRadius.tag,
          borderWidth: skin.outline.regular,
          opacity: isSkipped ? 0.7 : 1,
        }}
      >
        <View className="w-8 items-center">
          <View
            className="h-6 w-6 items-center justify-center"
            style={{
              backgroundColor: badge.fill,
              borderColor: badge.outline,
              borderRadius: theme.borderRadius.tag,
              borderWidth: skin.outline.regular,
            }}
          >
            <Text
              className="text-xs font-semibold"
              style={{ color: badge.ink, textDecorationLine }}
            >
              {set.isWarmup ? 'W' : set.setNumber}
            </Text>
          </View>
        </View>
        <View className="min-w-0 items-center px-0.5" style={{ flex: WEIGHT_COLUMN_FLEX }}>
          <Text
            className={`${isCramped ? 'text-sm' : 'text-base'} pr-1 tabular-nums`}
            style={valueStyle}
          >
            {set.weight}
            {weightUnitSuffix ?? ''}
          </Text>
        </View>
        <View className="min-w-0 flex-1 items-center px-0.5">
          <Text className="pr-1 text-base tabular-nums" style={valueStyle}>
            {set.reps}
          </Text>
        </View>
        {!isPreview ? (
          <View className="min-w-0 items-center px-0.5" style={{ flex: PARTIALS_COLUMN_FLEX }}>
            <Text className="pr-1 text-sm tabular-nums" style={valueStyle}>
              {partials > 0 ? `+${partials}` : '-'}
            </Text>
          </View>
        ) : null}
      </View>
      {set.setNote ? (
        <Text className="px-2 py-1 text-sm text-text-secondary">{set.setNote}</Text>
      ) : null}
    </View>
  );
}

function FlatSetRow({ set, isPreview = false, weightUnitSuffix }: SetRowProps) {
  const theme = useTheme();
  const isCramped = useIsCramped();
  const isCurrent = set.isCurrent;
  const isSkipped = set.isSkipped ?? false;
  const isHighlighted = isCurrent && !isSkipped;
  const setNumberColor = isHighlighted ? theme.colors.text.onAccent : theme.colors.text.secondary;
  const textDecoration = isSkipped ? ('line-through' as const) : ('none' as const);
  let valueColor = theme.colors.text.secondary;
  if (isSkipped) {
    valueColor = theme.colors.text.tertiary;
  } else if (isHighlighted) {
    valueColor = theme.colors.text.primary;
  }

  const hasPartials = (set.partials ?? 0) > 0;
  let partialColor = theme.colors.text.tertiary;
  if (isSkipped) {
    partialColor = theme.colors.text.tertiary;
  } else if (hasPartials) {
    partialColor = theme.colors.accent.primary;
  }

  return (
    <View>
      <View
        className="flex-row items-center rounded-tag py-1.5"
        style={{
          paddingVertical: theme.spacing.padding['1half'],
          borderRadius: theme.borderRadius.sm,
          backgroundColor: isHighlighted ? theme.colors.accent.primary10 : 'transparent',
          borderWidth: isHighlighted ? theme.borderWidth.thin : 0,
          borderColor: isHighlighted ? theme.colors.accent.primary20 : 'transparent',
          opacity: isSkipped ? 0.7 : 1,
        }}
      >
        <View className="w-6 items-center">
          <View
            className="h-5 w-5 items-center justify-center rounded-full"
            style={{
              backgroundColor: isHighlighted
                ? theme.colors.accent.primary
                : theme.colors.background.tint,
            }}
          >
            <Text
              className="text-xs font-semibold"
              style={{
                color: setNumberColor,
                textDecorationLine: textDecoration,
              }}
            >
              {set.isWarmup ? 'W' : set.setNumber}
            </Text>
          </View>
        </View>

        <View className="min-w-0 items-center px-0.5" style={{ flex: WEIGHT_COLUMN_FLEX }}>
          <Text
            className={`${isCramped ? 'text-sm' : 'text-base'} font-semibold tabular-nums`}
            style={{ color: valueColor, textDecorationLine: textDecoration }}
          >
            {set.weight}
            {weightUnitSuffix ?? ''}
          </Text>
        </View>

        <View className="min-w-0 flex-1 items-center px-0.5">
          <Text
            className="text-base font-semibold tabular-nums"
            style={{ color: valueColor, textDecorationLine: textDecoration }}
          >
            {set.reps}
          </Text>
        </View>

        {!isPreview ? (
          <View className="min-w-0 items-center px-0.5" style={{ flex: PARTIALS_COLUMN_FLEX }}>
            <Text
              className="text-sm tabular-nums"
              style={{
                color: partialColor,
                fontWeight:
                  !isSkipped && (set.partials ?? 0) > 0
                    ? theme.typography.fontWeight.bold
                    : theme.typography.fontWeight.normal,
                textDecorationLine: textDecoration,
              }}
            >
              {(set.partials ?? 0) > 0 ? `+${set.partials}` : '-'}
            </Text>
          </View>
        ) : null}
      </View>
      {set.setNote ? (
        <Text className="px-2 py-1 text-sm text-text-secondary">{set.setNote}</Text>
      ) : null}
    </View>
  );
}
