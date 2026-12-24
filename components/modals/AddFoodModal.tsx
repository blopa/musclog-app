import type { LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import {
  type FavoriteMealActions,
  FavoriteMealShortcuts,
} from '@/components/nutrition/FavoriteMealShortcuts';
import { FOOD_QUICK_ACTION_OPTIONS } from '@/components/nutrition/foodQuickActionOptions';
import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import { Chip } from '@/components/theme/Chip';
import { ListGroup } from '@/components/theme/ListGroup';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TrackingMethodButton } from '@/components/TrackingMethodButton';
import type { FoodQuickAction } from '@/constants/settings';
import { MealType } from '@/database/models';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import { defaultMealType } from '@/utils/defaultMealType';

const LOCKED_MEAL_TITLES: Partial<Record<MealType, { titleKey: string }>> = {
  breakfast: { titleKey: 'food.addFoodModal.titleForMeal.breakfast' },
  lunch: { titleKey: 'food.addFoodModal.titleForMeal.lunch' },
  dinner: { titleKey: 'food.addFoodModal.titleForMeal.dinner' },
  snack: { titleKey: 'food.addFoodModal.titleForMeal.snack' },
};

type AddFoodModalProps = {
  visible: boolean;
  onClose: () => void;
  favorites?: FavoriteMealActions;
  /** Only supplied by Food’s More options button; these shortcuts are already visible. */
  moreOptionsFor?: readonly FoodQuickAction[];
  onAiCameraPress?: (mealType: MealType) => void;
  onScanBarcodePress?: (mealType: MealType) => void;
  onSearchFoodPress?: (mealType: MealType) => void;
  onCreateCustomFoodPress?: (mealType: MealType) => void;
  onTrackCustomMealPress?: (mealType: MealType) => void;
  onQuickTrackMealPress?: (mealType: MealType) => void;
  onTrackWithExternalAiPress?: (mealType: MealType) => void;
  isAiEnabled?: boolean;
  preselectedMealType?: MealType | null;
  lockMealType?: boolean;
  hasSavedMeals?: boolean;
  onTrackFromSavedPress?: (mealType: MealType) => void;
  onTrackFromPrepPress?: (mealType: MealType) => void;
  onOpenPlannerPress?: () => void;
  onMyMealsPress?: (mealType: MealType) => void;
};

export function AddFoodModal({
  visible,
  onClose,
  onAiCameraPress,
  onScanBarcodePress,
  onSearchFoodPress,
  onCreateCustomFoodPress,
  onTrackCustomMealPress,
  onQuickTrackMealPress,
  onTrackWithExternalAiPress,
  isAiEnabled = true,
  preselectedMealType,
  lockMealType = false,
  hasSavedMeals = false,
  onTrackFromSavedPress,
  onTrackFromPrepPress,
  onOpenPlannerPress,
  onMyMealsPress,
  favorites,
  moreOptionsFor,
}: AddFoodModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const [selectedMeal, setSelectedMeal] = useKeyedState<MealType>(
    () => preselectedMealType ?? defaultMealType(),
    [visible, preselectedMealType]
  );
  const mealTypes = getMealTypeOptions(theme, t);
  const lockedMeal = lockMealType
    ? mealTypes.find((meal) => meal.id === preselectedMealType)
    : undefined;
  const lockedTitle = lockedMeal ? LOCKED_MEAL_TITLES[lockedMeal.id] : undefined;

  const rows: {
    key: FoodQuickAction;
    icon: LucideIcon;
    titleKey: string;
    descriptionKey?: string;
    onPress?: (mealType: MealType) => void;
  }[] = [
    {
      key: 'search',
      ...FOOD_QUICK_ACTION_OPTIONS.search,
      onPress: onSearchFoodPress,
    },
    {
      key: 'scan',
      ...FOOD_QUICK_ACTION_OPTIONS.scan,
      onPress: onScanBarcodePress,
    },
    {
      key: 'ai',
      ...FOOD_QUICK_ACTION_OPTIONS.ai,
      onPress: isAiEnabled ? onAiCameraPress : undefined,
    },
    {
      key: 'external',
      ...FOOD_QUICK_ACTION_OPTIONS.external,
      onPress: onTrackWithExternalAiPress,
    },
    {
      key: 'custom',
      ...FOOD_QUICK_ACTION_OPTIONS.custom,
      onPress: onCreateCustomFoodPress,
    },
    {
      key: 'customMeal',
      ...FOOD_QUICK_ACTION_OPTIONS.customMeal,
      onPress: onTrackCustomMealPress,
    },
    {
      key: 'quick',
      ...FOOD_QUICK_ACTION_OPTIONS.quick,
      onPress: onQuickTrackMealPress,
    },
    {
      key: 'batch',
      ...FOOD_QUICK_ACTION_OPTIONS.batch,
      onPress: onTrackFromPrepPress,
    },
    {
      key: 'planner',
      ...FOOD_QUICK_ACTION_OPTIONS.planner,
      onPress: onOpenPlannerPress,
    },
    {
      key: 'saved',
      ...FOOD_QUICK_ACTION_OPTIONS.saved,
      onPress: hasSavedMeals ? onTrackFromSavedPress : undefined,
    },
    {
      key: 'myMeals',
      ...FOOD_QUICK_ACTION_OPTIONS.myMeals,
      onPress: onMyMealsPress,
    },
  ];

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t(
        moreOptionsFor
          ? 'food.addFoodModal.moreTrackingMethods'
          : (lockedTitle?.titleKey ?? 'food.addFoodModal.title')
      )}
      subtitle={
        lockedMeal && !lockedTitle
          ? t('food.meals.addFoodTo', { meal: lockedMeal.label })
          : t('food.addFoodModal.subtitle')
      }
      maxHeight="92%"
    >
      <ScrollView
        className="-mx-6"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: theme.spacing.padding.xl }}
      >
        <View className="gap-8 px-6">
          {lockedMeal ? null : (
            <View>
              <SectionLabel className="mb-3">{t('food.addFoodModal.trackByMealType')}</SectionLabel>
              <View className="flex-row flex-wrap" style={{ gap: theme.spacing.gap.md }}>
                {mealTypes.map((meal) => (
                  <Chip
                    key={meal.id}
                    label={meal.label}
                    selected={selectedMeal === meal.id}
                    onPress={() => setSelectedMeal(meal.id)}
                  />
                ))}
              </View>
            </View>
          )}

          {visible && favorites ? (
            <FavoriteMealShortcuts
              mealType={selectedMeal}
              logDate={favorites.logDate}
              onFavoriteMealPress={favorites.onFavoriteMealPress}
              onLogged={favorites.onLogged}
              onFirstNutritionLog={favorites.onFirstNutritionLog}
              onClose={onClose}
            />
          ) : null}

          <View>
            <SectionLabel className="mb-3">{t('food.addFoodModal.trackingMethod')}</SectionLabel>
            <View className="gap-3">
              <ListGroup>
                {rows.map(({ key, icon, titleKey, descriptionKey, onPress }) =>
                  onPress && !moreOptionsFor?.includes(key) ? (
                    <TrackingMethodButton
                      key={key}
                      icon={icon}
                      title={t(titleKey)}
                      description={descriptionKey ? t(descriptionKey) : ''}
                      onPress={() => {
                        onPress(selectedMeal);
                        onClose();
                      }}
                    />
                  ) : null
                )}
              </ListGroup>
            </View>
          </View>
        </View>
      </ScrollView>
    </BottomPopUpMenu>
  );
}
