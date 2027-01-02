import type { AccessibilityActionEvent } from 'react-native';

export type CustomAccessibilityAction = {
  // `activate` is left out on purpose: React Native gives it to the double tap.
  name: 'longpress' | 'more' | 'makeActive';
  label: string;
  run: (() => void) | undefined;
};

export function customAccessibilityActions(actions: readonly CustomAccessibilityAction[]) {
  const offered = actions.filter((action) => action.run);

  return {
    accessibilityActions: offered.map(({ name, label }) => ({ name, label })),
    onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) => {
      offered.find((action) => action.name === nativeEvent.actionName)?.run?.();
    },
  };
}
