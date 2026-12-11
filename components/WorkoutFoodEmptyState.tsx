import type { TFunction } from 'i18next';
import { Dumbbell, Utensils } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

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
  const config = getConfig(type, t);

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
