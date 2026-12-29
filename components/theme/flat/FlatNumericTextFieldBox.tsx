import type { NumericTextFieldBoxProps } from 'platework/src/components/NumericTextField';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function FlatNumericTextFieldBox({
  size,
  width,
  minHeight,
  surface,
  focused,
  invalid,
  marked,
  children,
  className,
  style,
}: NumericTextFieldBoxProps) {
  const theme = useTheme();

  let borderColor = surface ? theme.colors.background.ink10 : 'transparent';
  if (invalid) {
    borderColor = theme.colors.status.error;
  } else if (focused && surface) {
    borderColor = theme.colors.accent.primary;
  }

  let fill = 'transparent';
  if (surface) {
    fill = size === 'field' ? theme.colors.background.card : theme.colors.background.cardElevated;
  }

  return (
    <View
      className={className}
      style={[
        {
          width: width ?? '100%',
          minHeight,
          justifyContent: 'center',
          borderRadius: theme.borderRadius.control,
          backgroundColor: fill,
          borderWidth: theme.borderWidth.thin,
          borderBottomWidth: theme.borderWidth.medium,
          borderColor,
          borderBottomColor: marked && !invalid ? theme.colors.accent.primary : borderColor,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
