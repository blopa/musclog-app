import { SectionLabel } from '@/components/theme/SectionLabel';
import { useDisplayFont } from '@/hooks/useDisplayFont';

// A heading, not a tag: a filled, plated label reads as a button.
export function PlatedHeadingTag({ label }: { label: string }) {
  const displayFont = useDisplayFont();

  return (
    <SectionLabel size="question" textStyle={displayFont}>
      {label}
    </SectionLabel>
  );
}
