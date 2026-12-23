import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { action } from 'storybook/actions';

import { Button } from '@/components/theme/Button';

type ModalRenderer = (close: () => void) => ReactNode;

/**
 * Shared launcher and modal mount host for modal stories.
 * Defaults to closed so desktop fit mode keeps the Storybook navigator accessible.
 */
export function ModalStoryHost({
  label,
  defaultOpen = false,
  children,
}: {
  label: string;
  defaultOpen?: boolean;
  children: ModalRenderer;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const close = () => {
    action(`${label}: closed`)();
    setOpen(false);
  };

  return (
    <View className="gap-4">
      <Button
        label={`Open ${label}`}
        onPress={() => {
          action(`${label}: opened`)();
          setOpen(true);
        }}
        width="full"
      />
      {open ? children(close) : null}
    </View>
  );
}

/**
 * Wraps a modal story with the canonical launcher host and args parameter.
 */
export function modalStory(
  label: string,
  renderModal: ModalRenderer,
  options?: { defaultOpen?: boolean }
) {
  return {
    render: (_args: Record<string, unknown>) => (
      <ModalStoryHost label={label} defaultOpen={options?.defaultOpen}>
        {renderModal}
      </ModalStoryHost>
    ),
  };
}

/**
 * Logs an action and closes the modal host.
 */
export function finishModal(close: () => void, label: string) {
  return (...args: unknown[]) => {
    action(label)(...args);
    close();
  };
}

/**
 * Async variant of {@link finishModal} that logs an action and closes the modal host.
 */
export function finishModalAsync(close: () => void, label: string) {
  return async (...args: unknown[]) => {
    action(label)(...args);
    close();
  };
}

/**
 * Async variant of {@link finishModal} that resolves with a caller-supplied value.
 */
export function finishModalAsyncWith<T>(close: () => void, label: string, result: T) {
  return async (...args: unknown[]) => {
    action(label)(...args);
    close();
    return result;
  };
}

/**
 * Async action logger for modal callbacks that should not close the host.
 */
export function recordModalAsync(label: string) {
  return async (...args: unknown[]) => {
    action(label)(...args);
  };
}

/**
 * Async action logger that resolves with a caller-supplied value without closing the host.
 */
export function recordModalAsyncWith<T>(label: string, result: T) {
  return async (...args: unknown[]) => {
    action(label)(...args);
    return result;
  };
}

export const DAY = new Date(2026, 11, 20, 12, 30);
export const FOOD_ID = 'storybook-food-rice';
export const CHICKEN_ID = 'storybook-food-chicken';
export const EXERCISE_ID = 'storybook-exercise-bench';
export const TEMPLATE_ID = 'storybook-workout-template';
export const WORKOUT_LOG_ID = 'storybook-workout-log';
export const PLAN_ID = 'storybook-plan';
