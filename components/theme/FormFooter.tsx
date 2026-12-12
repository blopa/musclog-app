import { Button } from '@/components/theme/Button';

type FormFooterProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
};

export function FormFooter({
  label,
  onPress,
  loading = false,
  disabled = false,
  testID,
}: FormFooterProps) {
  return (
    <Button
      label={label}
      variant="gradientCta"
      size="md"
      width="full"
      onPress={onPress}
      loading={loading}
      disabled={disabled || loading}
      testID={testID}
    />
  );
}
