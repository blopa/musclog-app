import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

// Reanimated keeps every ancestor of an exiting view mounted until its animation ends, the modal
// window included, after removing the rest of the content.
export function SkipExitingOnClose({ children }: { children: ReactNode }) {
  return (
    <LayoutAnimationConfig skipExiting>
      <View collapsable={false} style={styles.fill}>
        {children}
      </View>
    </LayoutAnimationConfig>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
