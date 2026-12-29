import {
  type BigNumberInputBoxProps,
  type BigNumberInputVariant,
  bigNumberInputWidth,
} from 'platework/src/components/BigNumberInput';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function FlatBigNumberInputBox({
  focused,
  variant,
  size,
  padding,
  children,
}: BigNumberInputBoxProps) {
  const theme = useTheme();
  const variantBorderColors: Record<BigNumberInputVariant, string> = {
    default: theme.colors.accent.primary50,
    success: theme.colors.accent.primary50,
    warning: theme.colors.status.warning50,
    error: theme.colors.status.error50,
    info: theme.colors.status.info50,
    accent: theme.colors.tint.primary20,
  };

  return (
    <View
      className="overflow-hidden rounded-control border border-ink/10 bg-bg-card"
      style={{
        width: bigNumberInputWidth(size),
        padding,
        borderColor: focused ? variantBorderColors[variant] : theme.colors.background.ink10,
      }}
    >
      {children}
    </View>
  );
}
