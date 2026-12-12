import { Plus } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { PlatedOptionCard } from '@/components/skin/PlatedOptionRow';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useTheme } from '@/hooks/useTheme';

const ADD_KEY_SIZE = 36;

type PlatedResultRowProps = {
  index: number;
  tile: ReactNode;
  children: ReactNode;
  onPress?: () => void;
  onAddPress: () => void;
};

function PlatedAddKey({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const press = usePressTravel();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.a11y.add')}
      hitSlop={6}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <SkinSurface
        tone="primary"
        plate="sm"
        outline="regular"
        tier="rect"
        radius={theme.borderRadius.inner}
        press={press.progress}
        faceStyle={{
          alignItems: 'center',
          height: ADD_KEY_SIZE,
          justifyContent: 'center',
          width: ADD_KEY_SIZE,
        }}
      >
        <Plus
          size={theme.iconSize.lg}
          color={theme.skin.tones?.primary.ink ?? theme.colors.text.onAccent}
          strokeWidth={3}
        />
      </SkinSurface>
    </Pressable>
  );
}

export function PlatedResultRow({
  index,
  tile,
  children,
  onPress,
  onAddPress,
}: PlatedResultRowProps) {
  return (
    <PlatedOptionCard index={index} selected={false} still={!onPress} onPress={onPress}>
      {() => (
        <>
          {tile}
          <View className="min-w-0 flex-1">{children}</View>
          <PlatedAddKey onPress={onAddPress} />
        </>
      )}
    </PlatedOptionCard>
  );
}
