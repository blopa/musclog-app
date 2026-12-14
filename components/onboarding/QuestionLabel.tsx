import { SectionLabel } from '@/components/theme/SectionLabel';
import { useDisplayFont } from '@/hooks/useDisplayFont';

type QuestionLabelProps = {
  children: string;
  required?: boolean;
};

export function QuestionLabel({ children, required }: QuestionLabelProps) {
  const displayFont = useDisplayFont();

  return (
    <SectionLabel size="question" required={required} textStyle={displayFont}>
      {children}
    </SectionLabel>
  );
}
