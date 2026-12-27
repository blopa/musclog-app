import { SectionLabel } from '@/components/theme/SectionLabel';
import { useDisplayFont } from '@/hooks/useDisplayFont';

export function PlatedSectionHeading({ label }: { label: string }) {
  const displayFont = useDisplayFont();

  return (
    <SectionLabel size="question" textStyle={displayFont}>
      {label}
    </SectionLabel>
  );
}
