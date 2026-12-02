import { UtensilsCrossed } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { type LoggyColors, useLoggyColors } from '@/components/loggy/useLoggyColors';
import { useTheme } from '@/hooks/useTheme';
import { type DominantMacro, dominantMacro, type MacroGrams } from '@/utils/dominantMacro';

const INK = '#1b314d';
const PAPER = '#fcf9f4';
const CRUST = '#d3966e';
const CRUMB = '#efd9b4';
const PROTEIN_HALO = '#ee8074';
const FAT_HALO = '#f5c84c';
const HALO_OPACITY = 0.36;

const STROKE = {
  stroke: INK,
  strokeWidth: 3.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

const MEAL_ICON_ART: Record<DominantMacro, (colors: LoggyColors) => ReactNode> = {
  protein: () => (
    <>
      <Circle cx={56} cy={55} r={42} fill={PROTEIN_HALO} fillOpacity={HALO_OPACITY} />
      <G {...STROKE}>
        <Path fill={PAPER} d="M43 69 32 80a6 6 0 1 1-8 8 6 6 0 1 1-8-8 6 6 0 0 1 8-5l11-12z" />
        <Path
          fill={CRUST}
          d="M35 65c-7-11-3-24 8-34 12-11 27-11 36-2 10 10 8 25-3 36-10 10-23 13-34 6z"
        />
        <Path fill="none" d="M48 42c5-5 11-7 17-6" />
      </G>
    </>
  ),
  carbs: (colors) => (
    <>
      <Circle cx={56} cy={55} r={42} fill={colors.body} fillOpacity={HALO_OPACITY} />
      <G {...STROKE}>
        <Path
          fill={CRUST}
          d="M30 46c-7-3-8-12-2-17 7-6 18-7 30-7s23 1 30 7c6 5 5 14-2 17v31c0 5-4 9-9 9H39c-5 0-9-4-9-9z"
        />
        <Path
          fill={CRUMB}
          d="M36 42c-6-2-7-7-2-10 5-3 13-4 24-4s19 1 24 4c5 3 4 8-2 10v34c0 2-2 4-4 4H40c-2 0-4-2-4-4z"
        />
        <Path fill="none" d="m49 48 4-3m11 16 4-3m-17 12 3-2" />
      </G>
    </>
  ),
  fat: (colors) => (
    <>
      <Circle cx={56} cy={55} r={42} fill={FAT_HALO} fillOpacity={HALO_OPACITY} />
      <G {...STROKE}>
        <Path
          fill={colors.deep}
          d="M53 22c12-1 15 13 22 24 7 11 13 19 10 30-3 12-15 17-31 16-16-1-26-8-27-20-1-11 6-20 12-30 6-11 7-19 14-20z"
        />
        <Path
          fill={colors.body}
          d="M54 29c7-1 10 11 16 21 6 10 11 17 9 25-3 8-12 12-25 11-12-1-20-6-21-15 0-9 6-17 12-27 4-7 5-15 9-15z"
        />
        <Circle cx={56} cy={69} r={11} fill={CRUST} />
      </G>
    </>
  ),
};

type MealMacroIconProps = {
  macros: MacroGrams;
  size: number;
};

export function MealMacroIcon({ macros, size }: MealMacroIconProps) {
  const theme = useTheme();
  const colors = useLoggyColors();
  const macro = dominantMacro(macros);

  if (macro === null) {
    return (
      <View style={{ width: size, height: size }} className="items-center justify-center">
        <UtensilsCrossed size={theme.iconSize.lg} color={theme.colors.text.secondary} />
      </View>
    );
  }

  return (
    <Svg {...DECORATIVE_SVG_PROPS} width={size} height={size} viewBox="0 0 112 112">
      <Rect width={112} height={112} rx={12} fill={PAPER} />
      {MEAL_ICON_ART[macro](colors)}
    </Svg>
  );
}
