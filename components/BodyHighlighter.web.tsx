import Body from '@mjcdev/react-body-highlighter';
import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { bodyFigureScale } from '@/utils/bodyFigureScale';
import { buildSlugIntensityMap, type MuscleSlug } from '@/utils/muscleGroupMapping';

type BodyHighlighterProps = {
  muscleGroups?: (string | null | undefined)[];
  slugIntensities?: ReadonlyMap<MuscleSlug, number>;
  onMusclePress?: (slug: MuscleSlug) => void;
  scale?: number;
};

const FIGURE_GAP = 32;

export default function BodyHighlighter({
  muscleGroups = [],
  slugIntensities,
  onMusclePress,
  scale = 1,
}: BodyHighlighterProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const intensityMap = slugIntensities ?? buildSlugIntensityMap(muscleGroups);
  const { width, onLayout } = useMeasuredWidth();
  const figureScale = bodyFigureScale(width, scale, FIGURE_GAP);

  if (intensityMap.size === 0) {
    return (
      <View className="flex-1 items-center justify-center py-12">
        <Text className="text-sm text-text-tertiary">{t('workoutDetail.noMuscleData')}</Text>
      </View>
    );
  }

  const data = Array.from(intensityMap.entries()).map(([slug, count]) => ({
    slug: slug as any,
    intensity: Math.min(count, 3) as 1 | 2 | 3,
  }));

  const colors: readonly string[] = [
    theme.colors.accent.primary + '55',
    theme.colors.accent.primary + '99',
    theme.colors.accent.primary,
  ];

  const handleClick = onMusclePress
    ? (part: { slug?: string }) => {
        if (part.slug) {
          onMusclePress(part.slug as MuscleSlug);
        }
      }
    : undefined;

  return (
    <View
      className="flex-row items-start justify-center py-4"
      style={{ gap: FIGURE_GAP }}
      onLayout={onLayout}
    >
      <View className="items-center gap-2">
        <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
          {t('workoutDetail.frontMuscles')}
        </Text>
        <Body
          data={data}
          side="front"
          scale={figureScale}
          colors={colors}
          border="none"
          onBodyPartClick={handleClick}
        />
      </View>
      <View className="items-center gap-2">
        <Text className="text-xs font-semibold" style={{ color: theme.colors.text.tertiary }}>
          {t('workoutDetail.backMuscles')}
        </Text>
        <Body
          data={data}
          side="back"
          scale={figureScale}
          colors={colors}
          border="none"
          onBodyPartClick={handleClick}
        />
      </View>
    </View>
  );
}
