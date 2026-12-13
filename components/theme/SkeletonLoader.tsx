import { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type SkeletonLoaderProps = {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  className?: string;
  color?: string;
  children?: ReactNode;
};

export const SKELETON_HIDDEN_PROPS = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
  pointerEvents: 'none',
} as const;

export function useSkeletonMask(isLoading: boolean, color: string) {
  const theme = useTheme();

  return (content: ReactNode, className?: string) =>
    isLoading ? (
      <SkeletonLoader borderRadius={theme.borderRadius.xs} className={className} color={color}>
        {content}
      </SkeletonLoader>
    ) : (
      content
    );
}

export function SkeletonLoader({
  width,
  height,
  borderRadius,
  className,
  color,
  children,
}: SkeletonLoaderProps) {
  const theme = useTheme();
  const fill = {
    borderRadius: borderRadius || theme.size.sm,
    backgroundColor: color ?? theme.colors.background.cardElevated,
    opacity: color ? theme.colors.opacity.full : theme.colors.opacity.medium,
  };

  if (children) {
    return (
      <View {...SKELETON_HIDDEN_PROPS} className={className ?? 'self-start'}>
        <View className="opacity-0">{children}</View>
        <View className="absolute inset-x-0 inset-y-0.5" style={fill} />
      </View>
    );
  }

  return (
    <View
      className={`${className || ''}`}
      style={{ width: width ?? '100%', height: height || theme.size.base, ...fill }}
    />
  );
}
