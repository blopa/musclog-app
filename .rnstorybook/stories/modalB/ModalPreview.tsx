import { type ReactNode, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/theme/Button';

// A real launcher keeps the Storybook navigator accessible in desktop fit
// mode. Every opening mounts a fresh copy; closing does not touch app state.
export function ModalPreview({
  label,
  children,
}: {
  label: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <View className="gap-4">
      <Button label={`Open ${label}`} onPress={() => setOpen(true)} width="full" />
      {open ? children(close) : null}
    </View>
  );
}

export const DAY = new Date(2026, 11, 20, 12, 30);
export const FOOD_ID = 'storybook-food-rice';
export const CHICKEN_ID = 'storybook-food-chicken';
export const EXERCISE_ID = 'storybook-exercise-bench';
export const TEMPLATE_ID = 'storybook-workout-template';
export const WORKOUT_LOG_ID = 'storybook-workout-log';
export const PLAN_ID = 'storybook-plan';
