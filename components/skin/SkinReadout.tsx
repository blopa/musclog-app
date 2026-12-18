import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type SkinReadoutProps = {
  accent?: string;
  background?: string;
  border?: string;
  children: ReactNode;
  className?: string;
  padding?: Pick<ViewStyle, 'paddingHorizontal' | 'paddingVertical'>;
  testID?: string;
};

// Readouts sit inside the surface. Keep offset plates and raised faces for controls.
export function SkinReadout({
  accent,
  background,
  border,
  children,
  className,
  padding,
  testID,
}: SkinReadoutProps) {
  const theme = useTheme();

  return (
    <View
      className={className}
      style={{
        backgroundColor: background ?? theme.colors.background.primary,
        borderColor: border ?? theme.colors.border.light,
        borderRadius: theme.borderRadius.tag,
        ...(accent ? { borderTopColor: accent, borderTopWidth: 2 } : {}),
        borderWidth: 1,
        ...padding,
      }}
      testID={testID}
    >
      {children}
    </View>
  );
}
