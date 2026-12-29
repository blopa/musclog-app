import { Pencil } from 'lucide-react-native';
import type {
  PickerFieldEditBadgeProps,
  PickerFieldIconProps,
} from 'platework/src/components/PickerField';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function FlatPickerFieldEditBadge({ compact }: PickerFieldEditBadgeProps) {
  const theme = useTheme();

  return (
    <Pencil
      size={compact ? theme.iconSize.xs : theme.iconSize.sm}
      color={theme.colors.text.secondary}
    />
  );
}

export function FlatPickerFieldIcon({ icon: Icon, compact }: PickerFieldIconProps) {
  const theme = useTheme();

  return (
    <View
      className={`flex-shrink-0 items-center justify-center rounded-full ${compact ? 'h-8 w-8' : 'h-10 w-10'}`}
      style={{
        backgroundColor: theme.colors.tint.indigo20,
      }}
    >
      <Icon
        size={compact ? theme.iconSize.sm : theme.iconSize.md}
        color={theme.colors.accent.primary}
      />
    </View>
  );
}
