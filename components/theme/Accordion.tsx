import { ChevronDown } from 'lucide-react-native';
import { ComponentType, ReactNode, useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { Sticker } from '@/components/skin/Sticker';
import { ChevronIndicator } from '@/components/theme/ChevronIndicator';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type AccordionProps = {
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
  count?: number;
  icon?: ComponentType<{ size: number; color: string }>;
  headerContent?: ReactNode;
  className?: string;
  animationDuration?: number;
  maxHeight?: number;
};

export function Accordion({
  title,
  isOpen,
  onToggle,
  children,
  count,
  icon: Icon,
  headerContent,
  className = '',
  animationDuration = 300,
  maxHeight,
}: AccordionProps) {
  const theme = useTheme();
  const maxHeightFinal = maxHeight || theme.size['250'] * 10;
  const rotation = useSharedValue(isOpen ? 180 : 0);
  const opacity = useSharedValue(isOpen ? 1 : 0);
  const height = useSharedValue(isOpen ? maxHeightFinal : 0);

  useEffect(() => {
    rotation.value = withTiming(isOpen ? 180 : 0, { duration: 200 });
    opacity.value = withTiming(isOpen ? 1 : 0, { duration: 250 });
    height.value = withTiming(isOpen ? maxHeightFinal : 0, { duration: animationDuration });
  }, [isOpen, rotation, opacity, height, maxHeightFinal, animationDuration]);

  const animatedChevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const animatedContentStyle = useAnimatedStyle(() => ({
    maxHeight: height.value,
    opacity: opacity.value,
    overflow: 'hidden',
  }));

  const handlePress = () => {
    onToggle();
  };

  const content = (
    <>
      <Pressable onPress={handlePress} className="overflow-hidden">
        <View className="flex-row items-center justify-between px-4 py-4">
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            {headerContent ? (
              headerContent
            ) : (
              <>
                {Icon ? (
                  <Sticker
                    size={32}
                    tilt={-4}
                    flatStyle={{ height: theme.iconSize.md, width: theme.iconSize.md }}
                    flatInk={theme.colors.accent.primary}
                  >
                    {(ink) => <Icon size={theme.iconSize.md} color={ink} />}
                  </Sticker>
                ) : null}
                <Text className="text-base font-semibold text-text-primary">
                  {title}
                  {count !== undefined ? (
                    <>
                      {' '}
                      <Text
                        className="text-sm font-normal"
                        style={{ color: theme.colors.status.brandPale }}
                      >
                        ({count})
                      </Text>
                    </>
                  ) : null}
                </Text>
              </>
            )}
          </View>
          <View className="shrink-0 justify-center pl-2">
            <ChevronIndicator
              icon={ChevronDown}
              size={theme.iconSize.md}
              color={theme.colors.text.tertiary}
              wrapGlyph={(glyph) => (
                <Animated.View style={animatedChevronStyle}>{glyph}</Animated.View>
              )}
            />
          </View>
        </View>
      </Pressable>
      <Animated.View style={animatedContentStyle} pointerEvents={isOpen ? 'auto' : 'none'}>
        <View className="border-t border-border-dark">{children}</View>
      </Animated.View>
    </>
  );

  if (isPlated(theme.skin)) {
    return (
      <SkinSurface
        tone="dark"
        plate="none"
        outline="regular"
        tier="rect"
        radius={theme.borderRadius.control}
        className={`mb-4 ${className}`}
        faceClassName="overflow-hidden"
      >
        {content}
      </SkinSurface>
    );
  }

  return (
    <View
      className={`mb-4 overflow-hidden rounded-control border border-border-dark bg-bg-card ${className}`}
    >
      {content}
    </View>
  );
}
