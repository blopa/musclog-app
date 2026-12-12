import { Plus } from 'lucide-react-native';

import { Button } from '@/components/theme/Button';

type HeaderCreateButtonProps = {
  label: string;
  onPress: () => void;
  testID?: string;
};

export function HeaderCreateButton({ label, onPress, testID }: HeaderCreateButtonProps) {
  return (
    <Button
      label={label}
      icon={Plus}
      iconPosition="left"
      variant="accent"
      size="sm"
      onPress={onPress}
      testID={testID}
    />
  );
}
