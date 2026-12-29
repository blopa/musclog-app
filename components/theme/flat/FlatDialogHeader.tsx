import { X } from 'lucide-react-native';
import type {
  DialogHeaderCloseKeyProps,
  DialogHeaderFrameProps,
} from 'platework/src/components/DialogHeader';
import { useLabels } from 'platework/src/config/hooks';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Pressable, View } from 'react-native';

export function FlatDialogHeaderFrame({ children }: DialogHeaderFrameProps) {
  const theme = useTheme();

  return (
    <View
      style={{
        borderBottomWidth: theme.borderWidth.thin,
        borderBottomColor: theme.colors.border.dark,
      }}
    >
      {children}
    </View>
  );
}

export function FlatDialogHeaderCloseKey({ onPress, disabled }: DialogHeaderCloseKeyProps) {
  const theme = useTheme();
  const labels = useLabels();

  return (
    <Pressable
      accessibilityLabel={labels.close}
      accessibilityRole="button"
      className="h-11 w-11 items-center justify-center"
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
    >
      <X size={theme.iconSize.sm} color={theme.colors.text.secondary} />
    </Pressable>
  );
}
