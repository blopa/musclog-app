import type { LucideIcon } from 'lucide-react-native';
import { ListRow } from 'platework/src/components/ListRow';

type TrackingMethodButtonProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  onPress: () => void;
};

export function TrackingMethodButton({
  icon,
  title,
  description,
  onPress,
}: TrackingMethodButtonProps) {
  return (
    <ListRow variant="grouped" icon={icon} title={title} subtitle={description} onPress={onPress} />
  );
}
