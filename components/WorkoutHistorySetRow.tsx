import { StickyNote } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated, type PlatedSkin, tiltFor, type ToneName } from 'platework/src/theme/skin';
import { addOpacityToHex } from 'platework/theme/color';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, type TextStyle, View, type ViewStyle } from 'react-native';

import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { useTheme } from '@/hooks/useTheme';
import { type Theme } from '@/theme';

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
  plated: boolean;
  headerRule?: ViewStyle;
  index: ReactNode;
  weight: ReactNode;
  reps: ReactNode;
  partials: ReactNode | null;
};

function SetColumns({ plated, headerRule, index, weight, reps, partials }: SetColumnsProps) {
  const cell = `min-w-0 items-center justify-center px-0.5 ${headerRule ? 'py-2' : ''}`;
  return (
    <>
      <View className={`${cell} ${plated ? 'w-12' : 'w-6'}`}>{index}</View>
      <View className={cell} style={[{ flex: WEIGHT_COLUMN_FLEX }, headerRule]}>
        {weight}
      </View>
      <View className={`${cell} flex-1`} style={headerRule}>
        {reps}
      </View>
      {partials ? (
        <View className={cell} style={[{ flex: PARTIALS_COLUMN_FLEX }, headerRule]}>
          {partials}
        </View>
      ) : null}
    </>
  );
}

export function SetTableHeader({ isPreview = false }: { isPreview?: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const displayFont = useDisplayFont();
  const { skin } = theme;
  const band = isPlated(skin) ? skin.tones.primary : null;
  const label = (text: string) => (
    <Text
      className={
        band ? 'px-1 text-center text-sm' : 'text-center text-xs font-semibold text-text-secondary'
      }
      style={band ? [{ color: band.ink }, displayFont] : undefined}
    >
      {text}
    </Text>
  );

  return (
    <View
      className={band ? 'flex-row' : 'flex-row px-2 py-2'}
      style={{
        backgroundColor: band?.fill ?? theme.colors.background.tint,
        borderBottomColor: band?.outline ?? theme.colors.border.light,
        borderBottomWidth: band ? skin.outline.strong : theme.borderWidth.thin,
      }}
    >
      <SetColumns
        plated={!!band}
        headerRule={
          band
            ? { borderStartColor: band.outline, borderStartWidth: skin.outline.regular }
            : undefined
        }
        index={label('#')}
        weight={label(t('workoutSession.weight'))}
        reps={label(t('workoutSession.reps'))}
        partials={isPreview ? null : label(t('workoutSession.partials'))}
      />
    </View>
  );
}

type SetNoteProps = {
  text: string;
  plated: boolean;
  ink: string;
  iconInk: string;
  wash: string;
};

function SetNote({ text, plated, ink, iconInk, wash }: SetNoteProps) {
  const { iconSize } = useTheme();
  return (
    <View
      testID="set-note"
      className={`flex-row items-start gap-2 rounded-inner px-2 py-1.5 ${plated ? 'mx-2 mb-2' : 'mt-1'}`}
      style={{ backgroundColor: wash }}
    >
      <View className="pt-0.5">
        <StickyNote size={iconSize.xs} color={iconInk} />
      </View>
      <Text className="min-w-0 flex-1 text-sm" style={{ color: ink }}>
        {text}
      </Text>
    </View>
  );
}

type SetRowLook = {
  plated: boolean;
  wrapperStyle?: ViewStyle;
  rowClass: string;
  rowStyle?: ViewStyle;
  figureSize: string;
  valueInk: string;
  unitInk: string | null;
  partialsInk: string;
  partialsWeight: TextStyle['fontWeight'];
  note: {
    plated: boolean;
    ink: string;
    iconInk: string;
    wash: string;
  };
};

type SetRowFlags = {
  isCurrent: boolean;
  isSkipped: boolean;
  marksPartials: boolean;
  ruled: boolean;
};

function platedLook(skin: PlatedSkin, flags: SetRowFlags, theme: Theme): SetRowLook {
  const { tones, outline } = skin;
  const face = flags.isCurrent ? tones.yellow : tones.dark;

  return {
    plated: true,
    wrapperStyle: {
      backgroundColor: face.fill,
      borderTopColor: tones.dark.outline,
      borderTopWidth: flags.ruled ? outline.regular : 0,
    },
    rowClass: 'flex-row items-center py-2',
    figureSize: 'text-lg',
    valueInk: flags.isSkipped ? face.inkSoft : face.ink,
    unitInk: face.inkSoft,
    partialsInk: flags.marksPartials ? face.ink : face.inkSoft,
    partialsWeight: flags.marksPartials
      ? theme.typography.fontWeight.semibold
      : theme.typography.fontWeight.normal,
    note: {
      plated: true,
      ink: face.ink,
      iconInk: face.inkSoft,
      wash: addOpacityToHex(face.ink, 0.1),
    },
  };
}

function flatLook(flags: Omit<SetRowFlags, 'ruled'>, theme: Theme): SetRowLook {
  const { colors, spacing, borderRadius, borderWidth, typography } = theme;
  let valueInk = colors.text.secondary;
  if (flags.isSkipped) {
    valueInk = colors.text.tertiary;
  } else if (flags.isCurrent) {
    valueInk = colors.text.primary;
  }

  return {
    plated: false,
    rowClass: 'flex-row items-center',
    rowStyle: {
      paddingVertical: spacing.padding['1half'],
      borderRadius: borderRadius.sm,
      backgroundColor: flags.isCurrent ? colors.tint.primary10 : 'transparent',
      borderWidth: flags.isCurrent ? borderWidth.thin : 0,
      borderColor: flags.isCurrent ? colors.tint.primary20 : 'transparent',
      opacity: flags.isSkipped ? 0.7 : 1,
    },
    figureSize: 'text-base',
    valueInk,
    unitInk: null,
    partialsInk: flags.marksPartials ? colors.accent.primary : colors.text.tertiary,
    partialsWeight: flags.marksPartials ? typography.fontWeight.bold : typography.fontWeight.normal,
    note: {
      plated: false,
      ink: colors.text.secondary,
      iconInk: colors.text.tertiary,
      wash: colors.background.tint,
    },
  };
}

type SetRowProps = {
  set: SetData;
  isPreview?: boolean;
  weightUnitSuffix?: string;
  ruled?: boolean;
};

export function SetRow({
  set,
  isPreview = false,
  weightUnitSuffix = '',
  ruled = false,
}: SetRowProps) {
  const theme = useTheme();
  const isCramped = useIsCramped();
  const isSkipped = set.isSkipped ?? false;
  const isCurrent = !!set.isCurrent && !isSkipped;
  const partials = set.partials ?? 0;
  const marksPartials = partials > 0 && !isSkipped;
  const { colors, skin } = theme;
  const look = isPlated(skin)
    ? platedLook(skin, { isCurrent, isSkipped, marksPartials, ruled }, theme)
    : flatLook({ isCurrent, isSkipped, marksPartials }, theme);
  const struck: TextStyle = { textDecorationLine: isSkipped ? 'line-through' : 'none' };
  let badgeTone: ToneName = 'paper';
  if (set.isWarmup) {
    badgeTone = 'orange';
  } else if (isCurrent) {
    badgeTone = 'dark';
  }

  return (
    <View style={look.wrapperStyle}>
      <View className={look.rowClass} style={look.rowStyle}>
        <SetColumns
          plated={look.plated}
          index={
            <Sticker
              size={theme.size['6']}
              tone={badgeTone}
              tilt={tiltFor(set.setNumber - 1)}
              flatClassName="h-5 w-5 items-center justify-center rounded-full"
              flatStyle={{
                backgroundColor: isCurrent ? colors.accent.primary : colors.background.tint,
              }}
              flatInk={isCurrent ? colors.text.onAccent : colors.text.secondary}
            >
              {(badgeInk) => (
                <Text
                  className="text-xs font-semibold tabular-nums"
                  style={[{ color: badgeInk }, struck]}
                >
                  {set.isWarmup ? 'W' : set.setNumber}
                </Text>
              )}
            </Sticker>
          }
          weight={
            <Text
              className={`${isCramped ? 'text-sm' : look.figureSize} text-center font-semibold tabular-nums`}
              style={[{ color: look.valueInk }, struck]}
            >
              {set.weight}
              {look.unitInk && weightUnitSuffix ? (
                <Text className="text-xs font-medium" style={{ color: look.unitInk }}>
                  {'\u202f'}
                  {weightUnitSuffix}
                </Text>
              ) : (
                weightUnitSuffix
              )}
            </Text>
          }
          reps={
            <Text
              className={`${look.figureSize} font-semibold tabular-nums`}
              style={[{ color: look.valueInk }, struck]}
            >
              {set.reps}
            </Text>
          }
          partials={
            isPreview ? null : (
              <Text
                className="text-sm tabular-nums"
                style={[
                  {
                    color: look.partialsInk,
                    fontWeight: look.partialsWeight,
                  },
                  struck,
                ]}
              >
                {partials > 0 ? `+${partials}` : '-'}
              </Text>
            )
          }
        />
      </View>
      {set.setNote ? <SetNote text={set.setNote} {...look.note} /> : null}
    </View>
  );
}

type WorkoutSetTableProps = Pick<SetRowProps, 'isPreview' | 'weightUnitSuffix'> & {
  sets: SetData[];
};

export function WorkoutSetTable({ sets, isPreview, weightUnitSuffix }: WorkoutSetTableProps) {
  const { skin } = useTheme();
  return (
    <>
      <SetTableHeader isPreview={isPreview} />
      <View className={isPlated(skin) ? undefined : 'gap-1 p-2'}>
        {sets.map((set, index) => (
          <SetRow
            key={set.setNumber}
            set={set}
            isPreview={isPreview}
            weightUnitSuffix={weightUnitSuffix}
            ruled={index > 0}
          />
        ))}
      </View>
    </>
  );
}
