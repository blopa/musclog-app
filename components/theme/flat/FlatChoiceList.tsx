import type { ChoiceListProps } from 'platework/src/components/ChoiceList';
import { ListGroup } from 'platework/src/components/ListGroup';
import { ListRow } from 'platework/src/components/ListRow';

export function FlatChoiceList({ choices, action }: ChoiceListProps) {
  return (
    <ListGroup>
      {choices.map(({ key, ...choice }) => (
        <ListRow key={key} variant="grouped" {...choice} />
      ))}
      {action ? <ListRow variant="grouped" {...action} /> : null}
    </ListGroup>
  );
}
