import type { ReactNode } from 'react';
import { experimental_LayoutConformance as LayoutConformance } from 'react-native';

type FlexRulesProps = { mode: 'strict' | 'compatibility'; children: ReactNode };

// React Native's default rules ("compatibility") stretch a box with no set height to all the room
// available once a child has `flexGrow`; "strict" lays out as a browser does.
// react-native-web has no LayoutConformance.
export function FlexRules({ mode, children }: FlexRulesProps) {
  if (!LayoutConformance) {
    return <>{children}</>;
  }

  return <LayoutConformance mode={mode}>{children}</LayoutConformance>;
}
