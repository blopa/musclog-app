import { Plus } from 'lucide-react-native';
import { StatCardBody, type StatCardProps } from 'platework/src/components/StatCard';

import { useTheme } from '@/hooks/useTheme';

export function FlatStatCard(props: StatCardProps) {
  const theme = useTheme();

  return (
    <StatCardBody
      {...props}
      palette={null}
      actionBadgeSize={theme.iconSize.sm}
      actionBadge={<Plus size={theme.iconSize.sm} color={theme.colors.accent.primary} />}
    />
  );
}
