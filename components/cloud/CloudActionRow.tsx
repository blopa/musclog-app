import type { LucideIcon } from 'lucide-react-native';
import { ListRow } from 'platework/src/components/ListRow';
import { TextButton, type TextButtonTone } from 'platework/src/components/TextButton';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';
import { View } from 'react-native';

export type CloudRowAction = {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  tone?: TextButtonTone;
  disabled?: boolean;
};

type CloudActionRowProps = {
  title: string;
  subtitle: string;
  icon?: LucideIcon;
  action: CloudRowAction | null;
};

export function CloudActionRow({ title, subtitle, icon, action }: CloudActionRowProps) {
  const isCramped = useIsCramped();
  const button = action ? <TextButton {...action} /> : null;

  if (!isCramped) {
    return (
      <ListRow variant="grouped" icon={icon} title={title} subtitle={subtitle} trailing={button} />
    );
  }

  return (
    <View>
      <ListRow variant="grouped" title={title} subtitle={subtitle} trailing={null} />
      {button ? <View className="px-4 pb-2">{button}</View> : null}
    </View>
  );
}
