import { Plus } from 'lucide-react-native';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PlatedKey } from '@/components/skin/PlatedKey';
import { PlatedOptionCard } from '@/components/skin/PlatedOptionRow';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { useTheme } from '@/hooks/useTheme';

const ADD_KEY_SIZE = 36;

type PlatedResultRowProps = {
  index: number;
  tile: ReactNode;
  children: ReactNode;
  onPress?: () => void;
  onAddPress?: () => void;
};

function PlatedAddKeyPlaceholder() {
  const theme = useTheme();

  return (
    <SkeletonLoader
      width={ADD_KEY_SIZE}
      height={ADD_KEY_SIZE}
      borderRadius={theme.borderRadius.inner}
      color={theme.colors.background.ink10}
    />
  );
}

function PlatedAddKey({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <PlatedKey
      face={ADD_KEY_SIZE}
      tone="primary"
      radius={theme.borderRadius.inner}
      accessibilityLabel={t('common.a11y.add')}
      hitSlop={6}
      onPress={onPress}
    >
      {(ink) => <Plus size={theme.iconSize.lg} color={ink} strokeWidth={3} />}
    </PlatedKey>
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
          {onAddPress ? <PlatedAddKey onPress={onAddPress} /> : <PlatedAddKeyPlaceholder />}
        </>
      )}
    </PlatedOptionCard>
  );
}
