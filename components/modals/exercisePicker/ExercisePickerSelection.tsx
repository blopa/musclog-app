import type { ReactNode } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import type { FullScreenScroller } from '@/components/modals/FullScreenModal';
import { useTheme } from '@/hooks/useTheme';

export function ExercisePickerSelection({
  scroller,
  children,
}: {
  scroller: FullScreenScroller;
  children: ReactNode;
}) {
  const theme = useTheme();

  return (
    <KeyboardAwareScrollView {...scroller} bottomOffset={16} keyboardShouldPersistTaps="handled">
      <View
        style={{
          paddingHorizontal: theme.spacing.padding.base,
          paddingTop: theme.spacing.padding.base,
        }}
      >
        {children}
      </View>
    </KeyboardAwareScrollView>
  );
}
