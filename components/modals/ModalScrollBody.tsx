import type { ReactNode } from 'react';
import { ScrollView, type ScrollViewProps, View } from 'react-native';

import { useScrollFade } from '@/hooks/useScrollFade';

type ModalScrollBodyProps = ScrollViewProps & { children: ReactNode };

export function ModalScrollBody({ children, ...scrollViewProps }: ModalScrollBodyProps) {
  const { scrollProps, FadeIndicator } = useScrollFade(undefined, 'subtle');

  return (
    <View style={{ flexShrink: 1 }}>
      <ScrollView {...scrollViewProps} {...scrollProps}>
        {children}
      </ScrollView>
      {FadeIndicator}
    </View>
  );
}
