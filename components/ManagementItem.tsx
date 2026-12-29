import { ListRow } from 'platework/src/components/ListRow';
import type { ComponentType } from 'react';

type ManagementItemProps = {
  title: string;
  description: string;
  icon: ComponentType<{ size: number; color: string }>;
  onPress?: () => void;
};

export function ManagementItem({ title, description, icon, onPress }: ManagementItemProps) {
  return (
    <ListRow variant="grouped" icon={icon} title={title} subtitle={description} onPress={onPress} />
  );
}
