import { Heart } from 'lucide-react-native';
import { View } from 'react-native';

import { SUPPORTER_MARK_COLORS } from '@/constants/supporter';
import { useTheme } from '@/hooks/useTheme';

/** The heart on its white disc, as the badged app icon draws it. Decorative: words name it. */
export function SupporterMark({ size }: { size: number }) {
  const theme = useTheme();

  return (
    <View
      className="items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        backgroundColor: SUPPORTER_MARK_COLORS.disc,
        borderWidth: 1,
        borderColor: theme.colors.border.light,
      }}
    >
      <Heart
        size={size * 0.56}
        color={SUPPORTER_MARK_COLORS.heart}
        fill={SUPPORTER_MARK_COLORS.heart}
      />
    </View>
  );
}
