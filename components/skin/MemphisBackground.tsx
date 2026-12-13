import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { useTheme, useThemeMode } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

const TILE_SIZE = 96;

// A small, deterministic stipple tile approximates print grain without a bitmap,
// an SVG noise filter, or hundreds of native views.
function grainPath(seed: number, count: number): string {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  return Array.from({ length: count }, () => {
    const x = (next() * (TILE_SIZE - 1)).toFixed(1);
    const y = (next() * (TILE_SIZE - 1)).toFixed(1);
    return `M${x} ${y}h0.5`;
  }).join(' ');
}

const LIGHT_GRAIN = grainPath(19, 650);
const TINT_GRAIN = grainPath(73, 450);

// Deliberately stationary and behind the screen's children. Keep cards, headers
// and navigation opaque, and never capture touches or accessibility focus.
export function MemphisBackground() {
  const { skin, colors } = useTheme();
  const mode = useThemeMode();
  const patternId = `memphis-grain-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (!isPlated(skin) || mode !== 'dark') {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Svg
        {...DECORATIVE_SVG_PROPS}
        pointerEvents="none"
        width="100%"
        height="100%"
        viewBox="0 0 360 760"
        preserveAspectRatio="xMidYMid slice"
      >
        <Defs>
          <Pattern
            id={patternId}
            width={TILE_SIZE}
            height={TILE_SIZE}
            patternUnits="userSpaceOnUse"
          >
            <Path
              d={LIGHT_GRAIN}
              stroke={colors.text.primary}
              strokeWidth={0.65}
              strokeOpacity={0.1}
              strokeLinecap="round"
            />
            <Path
              d={TINT_GRAIN}
              stroke={skin.tones.lilac.fill}
              strokeWidth={0.85}
              strokeOpacity={0.15}
              strokeLinecap="round"
            />
          </Pattern>
        </Defs>
        <Rect width={360} height={760} fill={`url(#${patternId})`} />

        <Path
          d="M75 26l12 -13 14 8 12 -14 14 7 11 -12 M270 492l12 -13 14 8 12 -14"
          fill="none"
          stroke={skin.swatches.pink}
          strokeWidth={2.5}
          strokeOpacity={0.24}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M-12 312l38 8 -25 28z M22 682l29 8 -23 20z"
          fill="none"
          stroke={skin.swatches.yellow}
          strokeWidth={2}
          strokeOpacity={0.2}
          strokeLinejoin="round"
        />
        <Path
          d="M300 177a70 70 0 0 1 70 -70 M294 663a84 84 0 0 1 84 -84"
          fill="none"
          stroke={skin.swatches.lightCyan}
          strokeWidth={6}
          strokeOpacity={0.15}
        />
        <Path
          d="M304 56h0.5 M314 56h0.5 M324 56h0.5 M334 56h0.5 M344 56h0.5 M309 66h0.5 M319 66h0.5 M329 66h0.5 M339 66h0.5 M314 76h0.5 M324 76h0.5 M334 76h0.5 M319 86h0.5 M329 86h0.5 M324 96h0.5 M4 545h0.5 M14 545h0.5 M24 545h0.5 M9 555h0.5 M19 555h0.5 M14 565h0.5"
          fill="none"
          stroke={skin.swatches.yellow}
          strokeWidth={2.4}
          strokeOpacity={0.23}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}
