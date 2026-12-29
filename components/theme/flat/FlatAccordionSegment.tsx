import type { AccordionSegmentProps } from 'platework/src/components/Accordion';
import { SurfaceColorProvider } from 'platework/src/context/SurfaceColorContext';
import { useTheme } from 'platework/src/hooks/useTheme';
import { SkinSurface } from 'platework/src/skin/SkinSurface';

export function FlatAccordionSegment({
  isFirst,
  isLast,
  className = '',
  children,
}: AccordionSegmentProps) {
  const theme = useTheme();
  const radius = theme.borderRadius.control;

  return (
    <SkinSurface
      className={`${isLast ? 'mb-4' : ''} ${className}`}
      faceClassName="overflow-hidden border border-border-dark bg-bg-card"
      faceStyle={{
        borderTopLeftRadius: isFirst ? radius : 0,
        borderTopRightRadius: isFirst ? radius : 0,
        borderBottomLeftRadius: isLast ? radius : 0,
        borderBottomRightRadius: isLast ? radius : 0,
        ...(!isFirst && { borderTopWidth: 0 }),
        ...(!isLast && { borderBottomWidth: 0 }),
      }}
    >
      <SurfaceColorProvider color={theme.colors.background.card}>{children}</SurfaceColorProvider>
    </SkinSurface>
  );
}
