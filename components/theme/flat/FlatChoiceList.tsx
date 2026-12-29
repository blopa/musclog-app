import type { ChoiceListProps } from 'platework/src/components/ChoiceList';

import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';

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
