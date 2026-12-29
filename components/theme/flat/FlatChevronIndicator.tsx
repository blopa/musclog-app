import type { ChevronIndicatorProps } from 'platework/src/components/ChevronIndicator';

export function FlatChevronIndicator({
  icon: Icon,
  compact: _compact,
  wrapGlyph,
  ...iconProps
}: ChevronIndicatorProps) {
  const glyph = <Icon {...iconProps} />;

  return wrapGlyph ? wrapGlyph(glyph) : glyph;
}
