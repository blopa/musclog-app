import { ArrowRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { SkinBox, SkinPressable } from '@/components/skin/SkinBox';
import { useCoachPersona } from '@/context/CoachPersonaContext';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';

type ChatMealPlanCarouselProps = {
  meals: {
    id: string;
    name: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
  }[];
  onSeeAll?: () => void;
};

const MAX_VISIBLE_MEALS = 4;

const MEAL_CARD_WIDTH = 156;
const SEE_ALL_CARD_WIDTH = 88;

export function ChatMealPlanCarousel({ meals, onSeeAll }: ChatMealPlanCarouselProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const persona = useCoachPersona();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { toDisplay, unitLabel } = useEnergyUnit();
  const { intuitiveEatingMode } = useSettings();
  const { width: screenWidth } = useWindowDimensions();

  if (!meals || meals.length === 0) {
    return null;
  }

  const visibleMeals = meals.slice(0, MAX_VISIBLE_MEALS);
  const hasMoreMeals = meals.length > MAX_VISIBLE_MEALS;
  const macros = [
    { key: 'protein', label: t('food.macros.proteinShort'), color: theme.colors.accent.primary },
    { key: 'carbs', label: t('food.macros.carbsShort'), color: theme.colors.status.indigo },
    { key: 'fats', label: t('food.macros.fatShort'), color: theme.colors.status.warning },
  ] as const;

  return (
    <View className="mt-2" style={{ width: screenWidth, marginLeft: -theme.spacing.padding.base }}>
      <View className="mb-2 flex-row items-center gap-2 px-4">
        <View
          className="rounded-full"
          style={{
            width: theme.size['8'],
            height: theme.size['8'],
            borderWidth: theme.borderWidth.medium,
            borderColor: theme.colors.accent.primary40,
            overflow: 'hidden',
          }}
        >
          <Image
            source={persona.avatarSource}
            style={{ width: theme.size['8'], height: theme.size['8'] }}
            resizeMode="cover"
          />
        </View>
        <Text className="text-xs font-medium" style={{ color: theme.colors.text.secondary }}>
          {persona.name}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          paddingLeft: theme.spacing.padding.base,
          paddingRight: theme.spacing.padding.base,
          gap: theme.spacing.gap.md,
          marginRight: theme.spacing.padding.base,
        }}
      >
        {visibleMeals.map((meal) => (
          <SkinBox
            nested
            key={meal.id}
            className="rounded-control border px-2 py-2"
            style={{
              backgroundColor: theme.colors.background.card,
              borderColor: theme.colors.border.light,
              width: MEAL_CARD_WIDTH,
            }}
          >
            <View className="items-center">
              <Text
                className="mb-1 text-center text-[11px] font-semibold leading-[14px] text-text-primary"
                numberOfLines={4}
              >
                {meal.name}
              </Text>

              <View className="mb-1 flex-row flex-wrap items-baseline justify-center gap-0.5">
                <Text
                  className="text-base font-semibold leading-none"
                  style={[
                    { color: theme.colors.text.primary },
                    intuitiveEatingMode ? blurFilter(4) : undefined,
                  ]}
                >
                  {intuitiveEatingMode ? '000' : formatRoundedDecimal(toDisplay(meal.calories), 2)}
                </Text>
                <Text
                  className="text-[10px] font-medium leading-none"
                  style={{ color: theme.colors.text.tertiary }}
                >
                  {unitLabel}
                </Text>
              </View>

              <View className="w-full flex-row items-center justify-between gap-0.5">
                {macros.map(({ key, label, color }) => (
                  <View
                    key={key}
                    className="flex-1 flex-row flex-wrap items-baseline justify-center gap-0.5"
                  >
                    <Text
                      className="text-[10px] font-semibold"
                      style={{ color: theme.colors.text.tertiary }}
                    >
                      {label}:
                    </Text>
                    <Text
                      className="text-[10px] font-bold leading-none"
                      style={[{ color }, intuitiveEatingMode ? blurFilter(4) : undefined]}
                    >
                      {t('common.weightFormatG', {
                        value: intuitiveEatingMode ? 0 : formatRoundedDecimal(meal[key], 2),
                      })}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </SkinBox>
        ))}

        {onSeeAll && hasMoreMeals ? (
          <SkinPressable
            onPress={onSeeAll}
            className="items-center justify-center rounded-control border px-1.5 py-2 active:opacity-70"
            style={{
              backgroundColor: theme.colors.background.card,
              borderColor: theme.colors.border.light,
              width: SEE_ALL_CARD_WIDTH,
            }}
          >
            <View
              className="mb-1 h-7 w-7 items-center justify-center rounded-full"
              style={{ backgroundColor: theme.colors.background.primary }}
            >
              <ArrowRight size={16} color={theme.colors.accent.primary} />
            </View>
            <Text
              className="text-center text-[10px] font-bold leading-tight text-text-primary"
              numberOfLines={2}
            >
              {t('common.seeAll')}
            </Text>
          </SkinPressable>
        ) : null}
      </ScrollView>
    </View>
  );
}
