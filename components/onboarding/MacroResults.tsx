import { GenericCard } from 'platework/src/components/GenericCard';
import { PlatedStatTile } from 'platework/src/skin/PlatedStatTile';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { MACRO_TONES } from '@/constants/macroTones';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';

const PLATED_BAR_HEIGHT = 16;

type Macro = keyof typeof MACRO_TONES;

export type MacroResult = {
  macro: Macro;
  label: string;
  initial: string;
  grams: number;
  pct: number;
};

function useMacroColors(): Record<Macro, string> {
  const theme = useTheme();
  const { skin } = theme;

  if (isPlated(skin)) {
    return {
      protein: skin.tones[MACRO_TONES.protein].fill,
      carbs: skin.tones[MACRO_TONES.carbs].fill,
      fat: skin.tones[MACRO_TONES.fat].fill,
    };
  }

  return {
    protein: theme.colors.status.indigo,
    carbs: theme.colors.accent.primary,
    fat: theme.colors.status.pink,
  };
}

function MacroResultTile({ macro, label, grams, pct }: MacroResult) {
  const theme = useTheme();
  const colors = useMacroColors();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const value = t('common.weightFormatG', { value: formatInteger(grams) });
  const share = `${formatInteger(pct)}%`;

  if (isPlated(theme.skin)) {
    return (
      <PlatedStatTile
        centered
        tone={MACRO_TONES[macro]}
        label={label}
        value={value}
        detail={share}
      />
    );
  }

  return (
    <GenericCard
      variant="flat"
      containerStyle={{ flex: 1, alignItems: 'center', paddingVertical: theme.spacing.padding.md }}
    >
      <Text
        className="mb-1 text-center text-xs font-semibold"
        style={{
          color: colors[macro],
          fontSize: theme.typography.fontSize.xxs,
          fontWeight: theme.typography.fontWeight.bold,
          marginBottom: theme.spacing.margin.xs,
        }}
      >
        {label}
      </Text>
      <Text
        className="text-center text-lg font-semibold leading-tight text-text-primary"
        style={{
          color: theme.colors.text.primary,
          fontSize: theme.typography.fontSize.lg,
          fontWeight: theme.typography.fontWeight.bold,
        }}
      >
        {value}
      </Text>
      <Text
        className="text-center text-[11px] font-medium text-text-tertiary"
        style={{
          color: theme.colors.text.tertiary,
          fontSize: theme.typography.fontSize.xs,
          fontWeight: theme.typography.fontWeight.medium,
        }}
      >
        {share}
      </Text>
    </GenericCard>
  );
}

export function MacroResultTiles({ macros }: { macros: MacroResult[] }) {
  return (
    <View className="mb-8 w-full flex-row gap-3">
      {macros.map((result) => (
        <MacroResultTile key={result.macro} {...result} />
      ))}
    </View>
  );
}

export function MacroSplitBar({ macros }: { macros: MacroResult[] }) {
  const theme = useTheme();
  const { skin } = theme;
  const colors = useMacroColors();
  const { t } = useTranslation();

  return (
    <View className="mb-6 w-full">
      <Text
        className="mb-2 text-center text-xs font-semibold"
        style={{
          color: theme.colors.text.tertiary,
          fontSize: theme.typography.fontSize.xxs,
          fontWeight: theme.typography.fontWeight.semibold,
          marginBottom: theme.spacing.margin.sm,
        }}
      >
        {t('nutritionGoals.results.macroSplit')}
      </Text>
      <View
        className="h-3 w-full flex-row overflow-hidden rounded-full"
        style={[
          {
            borderRadius: theme.borderRadius.full,
            backgroundColor: theme.colors.background.card,
          },
          isPlated(skin) && {
            height: PLATED_BAR_HEIGHT,
            borderRadius: theme.borderRadius.tag,
            borderWidth: skin.outline.regular,
            borderColor: skin.tones.dark.outline,
          },
        ]}
      >
        {macros.map(({ macro, pct }) => (
          <View
            key={macro}
            style={{ width: `${pct}%`, backgroundColor: colors[macro], minWidth: pct ? 4 : 0 }}
          />
        ))}
      </View>
      <View className="mt-2 flex-row justify-between px-0.5">
        {macros.map(({ macro, initial, pct }) => (
          <View key={macro} className="flex-row items-center gap-1">
            {isPlated(skin) ? (
              <View
                className="size-2.5 border"
                style={{ backgroundColor: colors[macro], borderColor: skin.tones.dark.outline }}
              />
            ) : null}
            <Text
              className="text-[10px] font-medium"
              style={{
                color: isPlated(skin) ? theme.colors.text.primary : colors[macro],
                fontSize: theme.typography.fontSize.xxs,
                fontWeight: theme.typography.fontWeight.medium,
              }}
            >
              {initial} {pct}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
