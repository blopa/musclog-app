import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

import { useTheme } from '@/hooks/useTheme';

export const LOGGY_STAGES = ['theme', 'card', 'white', 'black', 'checker'] as const;

export type LoggyStageName = (typeof LOGGY_STAGES)[number];

const CHECKER_TILE = 20;

function Checker() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" aria-hidden>
      <Defs>
        <Pattern
          id="loggy-stage-checker"
          width={CHECKER_TILE * 2}
          height={CHECKER_TILE * 2}
          patternUnits="userSpaceOnUse"
        >
          <Rect width={CHECKER_TILE * 2} height={CHECKER_TILE * 2} fill="#f4f5f4" />
          <Rect width={CHECKER_TILE} height={CHECKER_TILE} fill="#cfd3d1" />
          <Rect
            x={CHECKER_TILE}
            y={CHECKER_TILE}
            width={CHECKER_TILE}
            height={CHECKER_TILE}
            fill="#cfd3d1"
          />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#loggy-stage-checker)" />
    </Svg>
  );
}

export function LoggyStage({ stage, children }: { stage: LoggyStageName; children: ReactNode }) {
  const theme = useTheme();
  const background = {
    theme: undefined,
    card: theme.colors.background.card,
    white: '#ffffff',
    black: '#000000',
    checker: undefined,
  }[stage];

  return (
    <View
      className="items-center justify-center overflow-hidden rounded-card p-6"
      style={{ backgroundColor: background }}
    >
      {stage === 'checker' ? <Checker /> : null}
      {children}
    </View>
  );
}
