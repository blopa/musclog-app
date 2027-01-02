import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Dumbbell, Flame } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { Image, ImageSourcePropType, Text, View } from 'react-native';

import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';

type ChatWorkoutCardProps = {
  title: string;
  duration: string;
  level: string;
  exerciseCount: number;
  calories: number;
  image: ImageSourcePropType | { uri: string };
  onStartWorkout?: () => void;
};

export function ChatWorkoutCard({
  title,
  duration,
  level,
  exerciseCount,
  calories,
  image,
  onStartWorkout,
}: ChatWorkoutCardProps) {
  const theme = useTheme();
  const primaryInk = useSkinInk('primary', theme.colors.text.onAccent);
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  return (
    <GenericCard variant="flat">
      <View className="relative h-32">
        <Image source={image} className="h-full w-full" resizeMode="cover" />
        <LinearGradient
          colors={['transparent', theme.colors.background.scrim80]}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
          }}
        />
        <View className="absolute bottom-3 left-4">
          <Text className="mb-1 text-lg font-semibold text-text-primary">{title}</Text>
          <Text className="text-sm font-medium" style={{ color: theme.colors.accent.primary }}>
            {t('common.joinBullet', { first: duration, second: level })}
          </Text>
        </View>
      </View>

      <View className="p-4">
        <View className="mb-3 flex-row items-center justify-between">
          <View className="flex-row items-center gap-1">
            <Dumbbell size={theme.iconSize.sm} color={theme.colors.text.secondary} />
            <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
              {t('workouts.exerciseCountLabel', {
                count: exerciseCount,
                formattedCount: formatInteger(exerciseCount),
              })}
            </Text>
          </View>
          <View className="flex-row items-center gap-1">
            <Flame size={theme.iconSize.sm} color={theme.colors.text.secondary} />
            <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
              {formatEnergy(calories)} {unitLabel}
            </Text>
          </View>
        </View>

        <SkinPressable
          tone="primary"
          className="w-full flex-row items-center justify-center gap-2 rounded-control py-2.5 active:scale-95"
          style={{ backgroundColor: theme.colors.accent.primary }}
          accessibilityRole="button"
          onPress={onStartWorkout}
        >
          <Text className="font-bold" style={{ color: primaryInk }}>
            {t('startWorkout.label')}
          </Text>
          <ArrowRight size={theme.iconSize.md} color={primaryInk} />
        </SkinPressable>
      </View>
    </GenericCard>
  );
}
