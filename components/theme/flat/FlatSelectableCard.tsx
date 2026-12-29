import { Check } from 'lucide-react-native';
import type {
  SelectableCardCheckProps,
  SelectableCardSurfaceProps,
} from 'platework/src/components/SelectableCard';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function FlatSelectableCardSurface({ selected, children }: SelectableCardSurfaceProps) {
  const theme = useTheme();

  return (
    <SkinBox
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderRadius: theme.borderRadius.md,
        padding: theme.spacing.padding.md,
        borderWidth: theme.borderWidth.thin,
        borderColor: selected ? theme.colors.accent.primary : theme.colors.border.light,
      }}
    >
      {children}
    </SkinBox>
  );
}

export function FlatSelectableCardCheck({ selected }: SelectableCardCheckProps) {
  const theme = useTheme();

  return (
    <View
      style={{
        width: theme.size.xl,
        height: theme.size.xl,
        borderRadius: theme.borderRadius.md,
        backgroundColor: selected ? theme.colors.accent.primary : 'transparent',
        borderWidth: selected ? 0 : theme.borderWidth.medium,
        borderColor: theme.colors.text.tertiary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {selected ? (
        <Check
          size={theme.iconSize.sm}
          color={theme.colors.text.onAccent}
          strokeWidth={theme.strokeWidth.thick}
        />
      ) : null}
    </View>
  );
}
