import type { SheetSurfaceProps } from 'platework/src/components/SheetSurface';
import { sheetSurfaceColor } from 'platework/src/components/sheetSurfaceColor';
import { useTheme } from 'platework/src/hooks/useTheme';
import Animated from 'react-native-reanimated';

export function FlatSheetSurface({ ref, style, children }: SheetSurfaceProps) {
  const theme = useTheme();

  return (
    <Animated.View
      ref={ref}
      style={[
        {
          borderTopWidth: theme.borderWidth.thin,
          borderColor: theme.colors.border.dark,
          backgroundColor: sheetSurfaceColor(theme),
          overflow: 'hidden',
          borderTopLeftRadius: theme.borderRadius['3xl'],
          borderTopRightRadius: theme.borderRadius['3xl'],
          width: '100%',
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}
