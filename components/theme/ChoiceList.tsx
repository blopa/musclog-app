import type { ComponentType, ReactNode } from 'react';

import { PlatedChoiceRow } from '@/components/skin/PlatedOptionRow';
import { ListGroup } from '@/components/theme/ListGroup';
import { ListRow } from '@/components/theme/ListRow';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type Choice = {
  key: string;
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
};

type ChoiceListAction = {
  title: string;
  icon: ComponentType<{ size: number; color: string }>;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
};

export function ChoiceList({ choices, action }: { choices: Choice[]; action?: ChoiceListAction }) {
  const { skin } = useTheme();

  if (isPlated(skin)) {
    return (
      <>
        {choices.map(({ key, ...choice }, index) => (
          <PlatedChoiceRow key={key} index={index} {...choice} />
        ))}
        {action ? <ListRow variant="card" {...action} /> : null}
      </>
    );
  }

  return (
    <ListGroup>
      {choices.map(({ key, ...choice }) => (
        <ListRow key={key} variant="grouped" {...choice} />
      ))}
      {action ? <ListRow variant="grouped" {...action} /> : null}
    </ListGroup>
  );
}
