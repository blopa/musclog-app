import { Text } from 'react-native';

type FieldErrorProps = {
  message?: string | null;
};

export function FieldError({ message }: FieldErrorProps) {
  if (!message) {
    return null;
  }

  return (
    <Text accessibilityLiveRegion="polite" className="text-sm text-status-error">
      {message}
    </Text>
  );
}
