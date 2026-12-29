import type { ChoiceRowProps } from 'platework/src/components/ChoiceRow';
import { ListRow } from 'platework/src/components/ListRow';

export function FlatChoiceRow({ title, disabled = false, onPress }: ChoiceRowProps) {
  return <ListRow title={title} disabled={disabled} onPress={onPress} />;
}
