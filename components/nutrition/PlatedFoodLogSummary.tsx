import { LucideScale, Utensils } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { PlatedStatTile } from 'platework/src/skin/PlatedStatTile';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodLogDateTime } from '@/components/nutrition/FoodLogDateTime';
import { useTheme } from '@/hooks/useTheme';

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
        faceClassName="px-5 py-5"
      >
        <Text className="pr-2 text-3xl font-bold" style={[{ color: ink }, displayFont]}>
          {name}
        </Text>
      </SkinSurface>
      <FoodLogDateTime dateTime={dateTime} />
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
