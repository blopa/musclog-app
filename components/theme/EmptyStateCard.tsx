import { LucideIcon } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { Text, View } from 'react-native';

import { LoggyPose, type LoggyPoseName, useLoggyVisible } from '@/components/LoggyPose';
import { useTheme } from '@/hooks/useTheme';

const EMPTY_POSE_HEIGHT = 168;

type EmptyStateCardBaseProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  buttonLabel: string;
  onButtonPress: () => void;
  buttonVariant?: 'gradientCta' | 'secondary';
};

type EmptyStateCardProps = EmptyStateCardBaseProps &
  ({ bare: true; pose?: LoggyPoseName } | { bare?: false; pose?: never });

export function EmptyStateCard({
  icon: Icon,
  title,
  description,
  buttonLabel,
  onButtonPress,
  buttonVariant = 'secondary',
  bare = false,
  pose,
}: EmptyStateCardProps) {
  const theme = useTheme();
  const showLoggy = useLoggyVisible();
  const content = (
    <View className={`flex-col items-center gap-4 ${bare ? 'py-8' : 'p-6'}`}>
      {pose && showLoggy ? (
        <LoggyPose pose={pose} height={EMPTY_POSE_HEIGHT} />
      ) : (
        <Icon size={theme.iconSize['5xl']} color={theme.colors.text.tertiary} />
      )}

      <View className="flex-col items-center gap-2" style={{ maxWidth: theme.maxWidth['480'] }}>
        <Text className="text-center text-lg font-semibold leading-tight text-text-primary">
          {title}
        </Text>
        <Text className="text-center text-sm font-normal leading-relaxed text-text-secondary">
          {description}
        </Text>
      </View>

      <Button
        label={buttonLabel}
        variant={buttonVariant}
        width="full"
        onPress={onButtonPress}
        size="md"
      />
    </View>
  );

  if (bare) {
    return content;
  }

  return <GenericCard variant="flat">{content}</GenericCard>;
}
