import { ChevronDown } from 'lucide-react-native';
import { ReactNode, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { FieldSurface } from '@/components/skin/FieldSurface';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type TestPickerButtonProps = {
  label: string;
  icon: ReactNode;
  onPress: () => void;
  testID?: string;
};

function FlatPickerButton({ label, icon, onPress, testID }: TestPickerButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      className="h-12 w-full overflow-hidden rounded-control border border-ink/10 bg-bg-card active:bg-ink/5"
      onPress={onPress}
    >
      <View className="h-12 flex-row items-center justify-between px-4">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          {icon}
          <Text className="flex-1 font-medium text-text-primary" numberOfLines={1}>
            {label}
          </Text>
        </View>
        <View className="shrink-0 justify-center pl-2">
          <ChevronDown size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
        </View>
      </View>
    </Pressable>
  );
}

function PlatedPickerButton({ label, icon, onPress, testID }: TestPickerButtonProps) {
  const theme = useTheme();
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      testID={testID}
      className="w-full"
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
    >
      <FieldSurface focused={pressed}>
        <View className="h-12 flex-row items-center justify-between px-4">
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            {icon}
            <Text className="flex-1 font-medium text-text-primary" numberOfLines={1}>
              {label}
            </Text>
          </View>
          <View className="shrink-0 justify-center pl-2">
            <ChevronIndicator
              compact
              icon={ChevronDown}
              size={theme.iconSize.lg}
              color={theme.colors.text.tertiary}
            />
          </View>
        </View>
      </FieldSurface>
    </Pressable>
  );
}

export function PickerButton(props: TestPickerButtonProps) {
  const theme = useTheme();
  return isPlated(theme.skin) ? <PlatedPickerButton {...props} /> : <FlatPickerButton {...props} />;
}
