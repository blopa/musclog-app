import { Scale, X } from 'lucide-react-native';
import { ListAddButton } from 'platework/src/components/ListAddButton';
import { ScrollableChipRow } from 'platework/src/components/ScrollableChipRow';
import { SkeletonLoader } from 'platework/src/components/SkeletonLoader';
import { TextInput } from 'platework/src/components/TextInput';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import type FoodPortion from '@/database/models/FoodPortion';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import type { FoodFields, FoodFormSetter } from '@/utils/foodFormFields';
import { getFoodPortionIconComponent } from '@/utils/foodPortionIcons';
import { getMassUnitLabel, gramsToDisplay } from '@/utils/unitConversion';

type FoodServingSectionProps = {
  form: FoodFields;
  setField: FoodFormSetter<FoodFields>;
  portions: FoodPortion[];
  isLoading: boolean;
  onRemovePortion: (portionId: string) => void;
  onAddPortion: () => void;
};

export function FoodServingSection({
  form,
  setField,
  portions,
  isLoading,
  onRemovePortion,
  onAddPortion,
}: FoodServingSectionProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units } = useSettings();
  const { formatInteger } = useFormatAppNumber();

  return (
    <>
      <View>
        <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
          {t('food.foodDetails.serving')}
        </Text>
        <ScrollableChipRow
          inset="xl"
          tabs={[
            { id: 'per_100g', label: t('food.portions.100g') },
            {
              id: 'per_serving',
              label: t('food.foodDetails.perServing'),
            },
          ]}
          activeTab={form.nutritionBasis}
          onTabChange={(id) => setField('nutritionBasis', id as FoodFields['nutritionBasis'])}
          showContainer={false}
        />
      </View>

      {form.nutritionBasis === 'per_serving' ? (
        <TextInput
          label={t('food.foodDetails.servingName')}
          value={form.servingName}
          onChangeText={(value) => setField('servingName', value)}
          placeholder={t('food.foodDetails.servingNamePlaceholder')}
        />
      ) : null}

      <View>
        <Text className="mb-2 ml-1 text-sm font-medium text-text-secondary">
          {t('food.newCustomFood.portionSizes')}
        </Text>
        {isLoading ? (
          <SkeletonLoader width="100%" height={56} borderRadius={theme.borderRadius.lg} />
        ) : (
          <View
            style={{
              gap: theme.spacing.gap.base,
            }}
          >
            {portions.length === 0 ? (
              <Text className="mb-1 ml-1 text-sm text-text-tertiary">
                {t('food.newCustomFood.selectPortionSizes')}
              </Text>
            ) : null}
            {portions.map((portion) => {
              const IconComponent = getFoodPortionIconComponent(portion.icon) ?? Scale;
              const displayWeight =
                portion.gramWeight != null ? gramsToDisplay(portion.gramWeight, units) : null;
              const gramsLabel =
                displayWeight != null ? formatInteger(Math.round(displayWeight)) : null;
              const massUnit = getMassUnitLabel(units);
              return (
                <View
                  key={portion.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    borderRadius: theme.borderRadius.lg,
                    borderWidth: 1,
                    borderColor: theme.colors.background.ink20,
                    backgroundColor: theme.colors.background.primary,
                    paddingHorizontal: theme.spacing.padding.md,
                    paddingVertical: theme.spacing.padding.sm,
                    gap: theme.spacing.gap.sm,
                  }}
                >
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      flexShrink: 0,
                      borderRadius: theme.borderRadius.md,
                      backgroundColor: theme.colors.tint.primary10,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconComponent size={theme.iconSize.md} color={theme.colors.accent.primary} />
                  </View>
                  <Text
                    className="min-w-0 flex-1 text-base font-medium text-text-primary"
                    numberOfLines={2}
                  >
                    {portion.name}
                  </Text>
                  <View
                    style={{
                      flexShrink: 0,
                      borderRadius: theme.borderRadius.full,
                      backgroundColor: theme.colors.accent.primary,
                      paddingHorizontal: theme.spacing.padding.sm,
                      paddingVertical: theme.spacing.padding.xs,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.text.onAccent,
                      }}
                    >
                      {displayWeight != null
                        ? `(${gramsLabel}${massUnit})`
                        : t('food.foodDetails.namedServing')}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('food.newCustomFood.removePortion')}
                    hitSlop={12}
                    style={{ flexShrink: 0 }}
                    onPress={() => onRemovePortion(portion.id)}
                  >
                    <X size={theme.iconSize.md} color={theme.colors.text.tertiary} />
                  </Pressable>
                </View>
              );
            })}
            <ListAddButton
              disabled={isLoading}
              onPress={onAddPortion}
              label={
                portions.length === 0
                  ? t('food.newCustomFood.addPortionSizes')
                  : t('food.newCustomFood.addAnotherPortion')
              }
            />
          </View>
        )}
      </View>
    </>
  );
}
