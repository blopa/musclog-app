import {
  Box,
  Clock,
  CookingPot,
  Edit,
  type LucideIcon,
  MessageSquareText,
  PlusCircle,
  ScanLine,
  Search,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import {
  type FavoriteMealActions,
  FavoriteMealShortcuts,
} from '@/components/nutrition/FavoriteMealShortcuts';
import { getMealTypeOptions } from '@/components/nutrition/mealTypeOptions';
import { Chip } from '@/components/theme/Chip';
import { ListGroup } from '@/components/theme/ListGroup';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TrackingMethodButton } from '@/components/TrackingMethodButton';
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
  favorites,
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
    key: string;
    icon: LucideIcon;
    titleKey: string;
    descriptionKey: string;
    onPress?: (mealType: MealType) => void;
  }[] = [
    {
      key: 'search',
      icon: Search,
      titleKey: 'food.addFoodModal.searchFood.title',
      descriptionKey: 'food.addFoodModal.searchFood.description',
      onPress: onSearchFoodPress,
    },
    {
      key: 'scan',
      icon: ScanLine,
      titleKey: 'food.addFoodModal.scanBarcode.title',
      descriptionKey: 'food.addFoodModal.scanBarcode.description',
      onPress: onScanBarcodePress,
    },
    {
      key: 'ai',
      icon: Sparkles,
      titleKey: 'food.addFoodModal.aiCamera.title',
      descriptionKey: 'food.addFoodModal.aiCamera.description',
      onPress: isAiEnabled ? onAiCameraPress : undefined,
    },
    {
      key: 'external',
      icon: MessageSquareText,
      titleKey: 'food.addFoodModal.externalLog.title',
      descriptionKey: 'food.addFoodModal.externalLog.description',
      onPress: onTrackWithExternalAiPress,
    },
    {
      key: 'custom',
      icon: Edit,
      titleKey: 'food.addFoodModal.createCustomFood',
      descriptionKey: 'food.addFoodModal.createCustomFoodDescription',
      onPress: onCreateCustomFoodPress,
    },
    {
      key: 'customMeal',
      icon: UtensilsCrossed,
      titleKey: 'food.addFoodModal.trackCustomMeal',
      descriptionKey: 'food.addFoodModal.trackCustomMealDescription',
      onPress: onTrackCustomMealPress,
    },
    {
      key: 'quick',
      icon: PlusCircle,
      titleKey: 'food.addFoodModal.quickTrackMeal',
      descriptionKey: 'food.addFoodModal.quickTrackMealDescription',
      onPress: onQuickTrackMealPress,
    },
    {
      key: 'batch',
      icon: Box,
      titleKey: 'meals.prep.logFromBatch',
      descriptionKey: 'meals.prep.logFromBatchDesc',
      onPress: onTrackFromPrepPress,
    },
    {
      key: 'planner',
      icon: CookingPot,
      titleKey: 'meals.prep.planningTitle',
      descriptionKey: 'meals.prep.planningDescription',
      onPress: onOpenPlannerPress,
    },
    {
      key: 'saved',
      icon: Clock,
      titleKey: 'food.addFoodModal.trackFromSaved',
      descriptionKey: 'food.addFoodModal.trackFromSavedDescription',
      onPress: hasSavedMeals ? onTrackFromSavedPress : undefined,
    },
  ];

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t(lockedTitle?.titleKey ?? 'food.addFoodModal.title')}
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
                  onPress ? (
                    <TrackingMethodButton
                      key={key}
                      icon={icon}
                      title={t(titleKey)}
                      description={t(descriptionKey)}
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
