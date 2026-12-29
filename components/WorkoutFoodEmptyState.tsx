import type { TFunction } from 'i18next';
import { Dumbbell, Utensils } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { Sticker } from 'platework/src/skin/Sticker';
import { isPlated } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

import { EmptyStateCard } from './theme/EmptyStateCard';

type EmptyStateType = 'workout' | 'food';

type WorkoutFoodEmptyStateProps = {
  type: EmptyStateType;
  onButtonPress: () => void;
};

const getConfig = (type: EmptyStateType, t: TFunction) => {
  switch (type) {
    case 'workout':
      return {
        icon: Dumbbell,
        title: t('emptyStates.workout.title'),
        description: t('emptyStates.workout.description'),
        buttonLabel: t('emptyStates.workout.button'),
      };
    case 'food':
      return {
        icon: Utensils,
        title: t('emptyStates.food.title'),
        description: t('emptyStates.food.description'),
        buttonLabel: t('emptyStates.food.button'),
      };
  }
};

export function WorkoutFoodEmptyState({ type, onButtonPress }: WorkoutFoodEmptyStateProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const config = getConfig(type, t);

  if (isPlated(theme.skin)) {
    const food = type === 'food';
    const Icon = config.icon;

    return (
      <GenericCard variant="flat">
        <View className="gap-4 p-4">
          <View className="flex-row items-center gap-3">
            <Sticker size={44} tone={food ? 'primary' : 'yellow'} tilt={food ? -4 : 4}>
              {(ink) => <Icon size={theme.iconSize.xl} color={ink} strokeWidth={2.25} />}
            </Sticker>

            <View className="min-w-0 flex-1 gap-1">
              <Text
                className="text-lg font-bold leading-tight text-text-primary"
                style={displayFont}
              >
                {config.title}
              </Text>
              <Text className="text-sm leading-snug text-text-secondary">{config.description}</Text>
            </View>
          </View>

          <Button
            label={config.buttonLabel}
            icon={Icon}
            variant="accent"
            platedTone={food ? 'primary' : 'yellow'}
            width="full"
            onPress={onButtonPress}
          />
        </View>
      </GenericCard>
    );
  }

  return (
    <EmptyStateCard
      icon={config.icon}
      title={config.title}
      description={config.description}
      buttonLabel={config.buttonLabel}
      onButtonPress={onButtonPress}
    />
  );
}
