import { Chip } from 'platework/src/components/Chip';
import { ChipScroller } from 'platework/src/components/ChipScroller';

import type { AmountUnitChoice } from '@/utils/foodAmountEntry';

export function UnitChipRow({
  choices,
  choiceLabels,
  selected,
  label,
  massUnitLabel,
  gap,
  verticalPadding,
  onChoice,
}: {
  choices: readonly AmountUnitChoice[];
  choiceLabels: Record<string, string>;
  selected: AmountUnitChoice;
  label: string;
  massUnitLabel: string;
  gap: number;
  verticalPadding: number;
  onChoice: (choice: AmountUnitChoice) => void;
}) {
  return (
    <ChipScroller
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      gap={gap}
      verticalPadding={verticalPadding}
      testID="amount-unit-scroll"
      fadeTestID="amount-unit-fade"
    >
      {choices.map((choice) => (
        <Chip
          key={choice}
          label={choice === 'mass' ? massUnitLabel : choiceLabels[choice]}
          selected={choice === selected}
          onPress={() => onChoice(choice)}
          testID={`amount-unit-${choice}`}
        />
      ))}
    </ChipScroller>
  );
}
