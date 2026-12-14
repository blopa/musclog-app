import { Clock, LucideScale, Utensils } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import type { DecorPlacement } from '@/components/skin/decorTypes';
import { PlatedStatTile } from '@/components/skin/PlatedStatTile';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';

const DECOR: DecorPlacement[] = [
  { shape: 'squiggle', tone: 'cyan', anchor: 'bottomRight', x: 18, y: 12, size: 44 },
  { shape: 'sparks', tone: 'pink', anchor: 'bottomRight', x: 78, y: 10, size: 22 },
];

type PlatedFoodLogSummaryProps = {
  name: string;
  mealType: string;
  portion: string;
  dateTime: string;
};

export function PlatedFoodLogSummary({
  name,
  mealType,
  portion,
  dateTime,
}: PlatedFoodLogSummaryProps) {
  const theme = useTheme();
  const { tones } = usePlatedSkin();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const { ink } = tones.primary;

  return (
    <View className="mb-3 gap-3">
      <SkinSurface
        tone="primary"
        plate="lg"
        plateTone="pink"
        outline="strong"
        outlineColor={tones.dark.outline}
        tier="slab"
        seed="food-log-summary"
        radius={theme.borderRadius.card}
        faceClassName="gap-2 px-5 py-5"
        decor={DECOR}
      >
        <Text className="pr-2 text-3xl font-bold" style={[{ color: ink }, displayFont]}>
          {name}
        </Text>
        <View className="flex-row items-center gap-2">
          <Clock size={theme.iconSize.sm} color={ink} strokeWidth={2.5} />
          <Text className="min-w-0 flex-1 text-sm font-semibold" style={{ color: ink }}>
            {dateTime}
          </Text>
        </View>
      </SkinSurface>
      <View className="flex-row gap-3">
        <PlatedStatTile
          tone="orange"
          icon={Utensils}
          label={t('food.logDetails.mealType')}
          value={mealType}
        />
        <PlatedStatTile
          tone="cyan"
          icon={LucideScale}
          label={t('food.foodDetails.portionSize')}
          value={portion}
        />
      </View>
    </View>
  );
}
