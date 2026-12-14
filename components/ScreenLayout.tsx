import type { ReactElement, ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

import { MemphisBackground } from '@/components/skin/MemphisBackground';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';

type ScreenLayoutProps = {
  children: ReactNode;
  bottomBar?: ReactElement;
  onLayout?: ViewProps['onLayout'];
};

// Import this directly on screens without navigation so Metro can skip the menu and its providers.
export function ScreenLayout({ children, bottomBar, onLayout }: ScreenLayoutProps) {
  const insets = useAppSafeAreaInsets();

  return (
    <View
      className="flex-1 bg-bg-primary"
      onLayout={onLayout}
      style={{
        paddingTop: insets.top,
        ...(!bottomBar ? { paddingBottom: insets.bottom } : null),
      }}
    >
      <View className="relative flex-1 overflow-hidden">
        <MemphisBackground />
        {children}
      </View>
      {bottomBar}
    </View>
  );
}
