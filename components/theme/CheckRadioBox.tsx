import { Check } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type TestToggleProps = {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  type?: 'checkbox' | 'radio';
};

export function CheckRadioBox({ label, value, onValueChange, type = 'checkbox' }: TestToggleProps) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const indicatorColor =
    plated && theme.skin.tones ? theme.skin.tones.primary.ink : theme.colors.accent.primary;
  const renderIndicator = () => {
    if (!value) {
      return null;
    }

    if (type === 'checkbox') {
      return <Check size={theme.iconSize.sm} color={indicatorColor} />;
    }

    return <View className="h-3 w-3 rounded-full" style={{ backgroundColor: indicatorColor }} />;
  };

  const box = plated ? (
    <SkinSurface
      tone={value ? 'primary' : 'dark'}
      plate="none"
      outline="regular"
      tier="rect"
      radius={type === 'radio' ? theme.borderRadius.full : theme.borderRadius.tag}
      className="h-6 w-6"
      faceClassName="items-center justify-center"
    >
      {renderIndicator()}
    </SkinSurface>
  ) : (
    <View
      className={`h-6 w-6 items-center justify-center border border-ink/20 bg-bg-card ${
        type === 'radio' ? 'rounded-full' : 'rounded-tag'
      }`}
    >
      {renderIndicator()}
    </View>
  );

  return (
    <Pressable
      className="flex-row items-center gap-3 active:opacity-90"
      onPress={() => onValueChange(!value)}
    >
      {box}
      <Text className="text-sm font-medium text-text-primary">{label}</Text>
    </Pressable>
  );
}
