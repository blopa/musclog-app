import { memo, ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { blurFilter } from '@/utils/blurFilter';

import { ListAddButton } from './theme/ListAddButton';
import { useSkeletonMask } from './theme/SkeletonLoader';

type MealSectionProps = {
  title: string;
  totalCalories: number;
  totalProtein?: number;
  totalCarbs?: number;
  totalFat?: number;
  children: ReactNode;
  onAddFood?: () => void;
  menuButton?: ReactNode;
  intuitiveMode?: boolean;
  compact?: boolean;
};

type AddFoodButtonProps = {
  mealType?: string;
  onPress?: () => void;
};

function AddFoodButton({ mealType, onPress }: AddFoodButtonProps) {
  const { t } = useTranslation();
  const buttonText = mealType
    ? t('food.meals.addFoodTo', { meal: mealType })
    : t('food.meals.addFood');

  return <ListAddButton label={buttonText} onPress={onPress} />;
}

export type MealSectionHeaderProps = {
  title: string;
  totalCalories: number;
  totalProtein?: number;
  totalCarbs?: number;
  totalFat?: number;
  menuButton?: ReactNode;
  intuitiveMode?: boolean;
  compact?: boolean;
  isLoading?: boolean;
};

export const MealSectionHeader = memo(function MealSectionHeader({
  title,
  totalCalories,
  totalProtein = 0,
  totalCarbs = 0,
  totalFat = 0,
  menuButton,
  intuitiveMode = false,
  compact = false,
  isLoading = false,
}: MealSectionHeaderProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const { formatEnergy, unitLabel } = useEnergyUnit();
  const mask = useSkeletonMask(isLoading, theme.colors.background.ink10);

  const macroGrams = (grams: number) =>
    t('common.weightFormatG', {
      value: intuitiveMode ? 0 : formatInteger(Math.round(grams)),
    });
  const macroSummaryAccessibilityLabel = [
    t('common.labelColonValue', {
      label: t('food.macros.protein'),
      value: macroGrams(totalProtein),
    }),
    t('common.labelColonValue', {
      label: t('food.macros.carbsTotal'),
      value: macroGrams(totalCarbs),
    }),
    t('common.labelColonValue', {
      label: t('food.macros.fat'),
      value: macroGrams(totalFat),
    }),
  ].join(', ');

  return (
    <View
      className={`flex-row items-center justify-between gap-3 ${compact ? 'mb-1 mt-3' : 'mb-2 mt-5'}`}
    >
      {mask(
        <Text className="shrink-0 text-lg font-semibold text-text-primary">{title}</Text>,
        'shrink-0'
      )}
      <View className="min-w-0 shrink flex-row items-center gap-1">
        <View className="min-w-0 shrink items-end">
          {mask(
            <Text
              className="text-sm font-semibold tabular-nums text-text-primary"
              style={intuitiveMode ? blurFilter(5) : undefined}
            >
              {intuitiveMode
                ? `0 ${unitLabel}`
                : `${formatEnergy(totalCalories, { useGrouping: false })} ${unitLabel}`}
            </Text>,
            'self-end'
          )}
          {totalProtein > 0 || totalCarbs > 0 || totalFat > 0
            ? mask(
                <View
                  accessible
                  accessibilityLabel={macroSummaryAccessibilityLabel}
                  className="flex-row flex-wrap items-center justify-end"
                  style={intuitiveMode ? blurFilter(4) : undefined}
                >
                  <Text className="text-xs tabular-nums">
                    <Trans
                      i18nKey="common.macroSummaryRich"
                      values={{
                        protein: t('common.labelColonValue', {
                          label: t('food.macros.proteinShort'),
                          value: t('common.weightFormatG', {
                            value: intuitiveMode ? 0 : formatInteger(Math.round(totalProtein)),
                          }),
                        }),
                        carbs: t('common.labelColonValue', {
                          label: t('food.macros.carbsShort'),
                          value: t('common.weightFormatG', {
                            value: intuitiveMode ? 0 : formatInteger(Math.round(totalCarbs)),
                          }),
                        }),
                        fat: t('common.labelColonValue', {
                          label: t('food.macros.fatShort'),
                          value: t('common.weightFormatG', {
                            value: intuitiveMode ? 0 : formatInteger(Math.round(totalFat)),
                          }),
                        }),
                      }}
                      components={{
                        protein: <Text style={{ color: theme.colors.macros.protein.text }} />,
                        carbs: <Text style={{ color: theme.colors.macros.carbs.text }} />,
                        fat: <Text style={{ color: theme.colors.macros.fat.text }} />,
                        separator: <Text className="text-text-tertiary" />,
                      }}
                    />
                  </Text>
                </View>,
                'self-end'
              )
            : null}
        </View>
        {menuButton}
      </View>
    </View>
  );
});

export const MealSection = memo(function MealSection({
  title,
  totalCalories,
  totalProtein = 0,
  totalCarbs = 0,
  totalFat = 0,
  children,
  onAddFood,
  menuButton,
  intuitiveMode = false,
  compact = false,
}: MealSectionProps) {
  return (
    <View>
      <MealSectionHeader
        title={title}
        totalCalories={totalCalories}
        totalProtein={totalProtein}
        totalCarbs={totalCarbs}
        totalFat={totalFat}
        menuButton={menuButton}
        intuitiveMode={intuitiveMode}
        compact={compact}
      />

      <View className={compact ? 'gap-2' : 'gap-3'}>
        {children}

        {compact ? null : <AddFoodButton mealType={title} onPress={onAddFood} />}
      </View>
    </View>
  );
});
