import { SectionLabel } from '@/components/theme/SectionLabel';
import { useDisplayFont } from '@/hooks/useDisplayFont';

export function PlatedHeadingTag({ label }: { label: string }) {
  const displayFont = useDisplayFont();

  return (
    <SectionLabel size="question" textStyle={displayFont}>
      {label}
    </SectionLabel>
  );
}
