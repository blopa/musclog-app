import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';
import { VictoryPie } from 'victory';

import { chartSkinStyle } from '@/components/charts/chartConstants';
import { useTheme } from '@/hooks/useTheme';
import { Theme } from '@/theme';

type MacroColor =
  | Theme['colors']['macros']['protein']['bg']
  | Theme['colors']['macros']['carbs']['bg']
  | Theme['colors']['macros']['fat']['bg']
  | Theme['colors']['macros']['fiber']['bg'];

type MacroDatum = { value: number; color: MacroColor; x: string };

type MacrosPizzaChartProps = {
  protein: number;
  carbs: number;
  fats: number;
  fiber?: number;
  size?: number;
  showInsight?: boolean;
  insightMessage?: {
    title: string;
    subtitle: string;
  };
};

export function MacrosPizzaChart({
  protein,
  carbs,
  fats,
  fiber = 0,
  size,
  showInsight = true,
  insightMessage,
}: MacrosPizzaChartProps) {
  const theme = useTheme();
  const chartSkin = chartSkinStyle(theme);
  const { t } = useTranslation();
  const sizeFinal = size || theme.size['48'];

  const data: MacroDatum[] = [
    {
      x: 'P',
      value: protein,
      color: (chartSkin?.palette[5] ?? theme.colors.macros.protein.bg) as MacroColor,
    },
    {
      x: 'C',
      value: carbs,
      color: (chartSkin?.palette[0] ?? theme.colors.macros.carbs.bg) as MacroColor,
    },
    {
      x: 'F',
      value: fats,
      color: (chartSkin?.palette[4] ?? theme.colors.macros.fat.bg) as MacroColor,
    },
    ...(fiber > 0
      ? [
          {
            x: 'f',
            value: fiber,
            color: (chartSkin?.palette[1] ?? theme.colors.macros.fiber.bg) as MacroColor,
          },
        ]
      : []),
  ].filter((d) => d.value > 0);

  if (data.length === 0) {
    data.push({
      x: 'empty',
      value: 1,
      color: (chartSkin?.palette[5] ?? theme.colors.macros.protein.bg) as MacroColor,
    });
  }

  return (
    <View
      className="relative items-center justify-center"
      style={{ width: sizeFinal, height: sizeFinal }}
    >
      <VictoryPie
        standalone={true}
        width={sizeFinal}
        height={sizeFinal}
        padding={0}
        data={data}
        y="value"
        x="x"
        innerRadius={sizeFinal * 0.38}
        labels={() => null}
        colorScale={data.map((d) => d.color)}
        style={{
          data: {
            stroke: chartSkin?.outlineColor ?? 'transparent',
            strokeWidth: chartSkin?.outlineWidth ?? theme.strokeWidth.none,
          },
        }}
      />

      {showInsight ? (
        <View className="absolute items-center">
          <Text
            className="font-bold text-text-secondary"
            style={{ fontSize: theme.typography.fontSize.xs }}
          >
            {insightMessage?.title || t('nutritionGoals.balance')}
          </Text>
          <Text className="font-bold text-text-primary">
            {insightMessage?.subtitle || t('nutritionGoals.optimal')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
