import { MemphisBackground } from 'platework/src/skin/MemphisBackground';
import { type ReactElement, type ReactNode, use } from 'react';
import { View } from 'react-native';

import { BarBelowContext } from '@/components/navigation/BarBelowContext';
import { useAppSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';

type ScreenLayoutProps = {
  children: ReactNode;
  bottomBar?: ReactElement;
};

export function ScreenLayout({ children, bottomBar }: ScreenLayoutProps) {
  const insets = useAppSafeAreaInsets();
  const barBelow = use(BarBelowContext);

  return (
    <View
      className="flex-1 bg-bg-primary"
      style={{
        paddingTop: insets.top,
        ...(bottomBar || barBelow ? null : { paddingBottom: insets.bottom }),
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
