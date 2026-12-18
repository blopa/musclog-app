import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

export function isChevronIcon(icon: LucideIcon) {
  return (
    icon != null &&
    (icon === ChevronDown || icon === ChevronLeft || icon === ChevronRight || icon === ChevronUp)
  );
}

type ChevronIndicatorProps = LucideProps & {
  icon: LucideIcon;
  compact?: boolean;
  wrapGlyph?: (glyph: ReactNode) => ReactNode;
};

/** A visual cue only. Its existing row, picker or button still owns the hit target. */
export function ChevronIndicator({
  icon: Icon,
  compact = false,
  wrapGlyph,
  ...iconProps
}: ChevronIndicatorProps) {
  const { skin } = useTheme();
  const glyph = isPlated(skin) ? (
    <Icon {...iconProps} size={compact ? 12 : 16} color={skin.tones.dark.ink} />
  ) : (
    <Icon {...iconProps} />
  );
  const content = wrapGlyph ? wrapGlyph(glyph) : glyph;

  if (!isPlated(skin)) {
    return content;
  }

  const face = compact ? 16 : 22;
  return (
    <View pointerEvents="none" aria-hidden style={{ flexShrink: 0 }}>
      <SkinSurface
        tone="dark"
        plate="sm"
        radius={4}
        faceStyle={{ width: face, height: face, alignItems: 'center', justifyContent: 'center' }}
      >
        {content}
      </SkinSurface>
    </View>
  );
}
