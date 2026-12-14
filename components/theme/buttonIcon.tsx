import type { LucideIcon } from 'lucide-react-native';
import { isValidElement, type ReactNode } from 'react';
import { View } from 'react-native';

import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';

export type ButtonIcon =
  LucideIcon | ReactNode | ((props: { size?: number; color?: string }) => ReactNode);

export function renderButtonIcon(
  Icon: ButtonIcon | undefined,
  size: number,
  color: string,
  iconBgColor: string | undefined,
  loading: boolean
): ReactNode {
  let glyph: ReactNode = null;
  if (loading) {
    glyph = <ThemedActivityIndicator size="small" color={color} />;
  } else if (isValidElement(Icon)) {
    return Icon;
  } else if (typeof Icon === 'function' || (typeof Icon === 'object' && (Icon as any)?.render)) {
    const Comp = Icon as any;
    glyph = <Comp size={size} color={color} />;
  } else if (Icon) {
    return Icon as ReactNode;
  }

  if (glyph && iconBgColor) {
    return (
      <View
        className="h-8 w-8 items-center justify-center rounded-full"
        style={{ backgroundColor: iconBgColor }}
      >
        {glyph}
      </View>
    );
  }

  return glyph;
}
