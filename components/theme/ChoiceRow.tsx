import type { LucideIcon } from 'lucide-react-native';
import { Text } from 'react-native';

import { PlatedOptionCard, PlatedOptionTile } from '@/components/skin/PlatedOptionRow';
import { ListRow } from '@/components/theme/ListRow';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type ChoiceRowProps = {
  index: number;
  title: string;
  tileIcon: LucideIcon;
  disabled?: boolean;
  onPress: () => void;
};

export function ChoiceRow({ index, title, tileIcon, disabled = false, onPress }: ChoiceRowProps) {
  const { skin } = useTheme();

  if (!isPlated(skin)) {
    return <ListRow title={title} disabled={disabled} onPress={onPress} />;
  }

  return (
    <PlatedOptionCard
      index={index}
      selected={false}
      dimmed={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
    >
      {({ ink }) => (
        <>
          <PlatedOptionTile index={index} icon={tileIcon} />
          <Text className="min-w-0 flex-1 text-base font-semibold" style={{ color: ink }}>
            {title}
          </Text>
        </>
      )}
    </PlatedOptionCard>
  );
}
