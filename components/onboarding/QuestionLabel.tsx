import { SectionLabel } from 'platework/src/components/SectionLabel';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';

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
