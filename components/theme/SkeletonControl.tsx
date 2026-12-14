import { ReactNode } from 'react';
import { View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { SKELETON_HIDDEN_PROPS } from '@/components/theme/SkeletonLoader';
import { useTheme } from '@/hooks/useTheme';

type SkeletonControlProps = {
  sizedBy: ReactNode;
  className?: string;
  children: ReactNode;
};

export function SkeletonControl({
  sizedBy,
  className = 'justify-center',
  children,
}: SkeletonControlProps) {
  const theme = useTheme();

  return (
    <View {...SKELETON_HIDDEN_PROPS}>
      <View className="opacity-0">{sizedBy}</View>
      <View className="absolute inset-0">
        <SkinBox
          className={`flex-1 flex-row items-center gap-2 rounded-control border bg-bg-card px-3 ${className}`}
          style={{ borderColor: theme.colors.background.ink5 }}
        >
          {children}
        </SkinBox>
      </View>
    </View>
  );
}
