import { Plus } from 'lucide-react-native';

import { TextButton } from '@/components/theme/TextButton';

type HeaderCreateButtonProps = {
  label: string;
  onPress: () => void;
  testID?: string;
};

export function HeaderCreateButton({ label, onPress, testID }: HeaderCreateButtonProps) {
  return (
    <TextButton
      label={label}
      icon={Plus}
      iconPosition="left"
      align="center"
      onPress={onPress}
      testID={testID}
    />
  );
}
