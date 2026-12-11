import {
  Clock,
  Edit,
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
import { Chip } from '@/components/theme/Chip';
import { ListGroup } from '@/components/theme/ListGroup';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TrackingMethodButton } from '@/components/TrackingMethodButton';
import { MealType } from '@/database/models';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useTheme } from '@/hooks/useTheme';
import { mealTypeForHour } from '@/utils/mealTypeForHour';

type AddFoodModalProps = {
  visible: boolean;
  onClose: () => void;
  onAiCameraPress?: (mealType: MealType) => void;
  onScanBarcodePress?: (mealType: MealType) => void;
  onSearchFoodPress?: (mealType: MealType) => void;
  onCreateCustomFoodPress?: (mealType: MealType) => void;
  onTrackCustomMealPress?: (mealType: MealType) => void;
  onQuickTrackMealPress?: (mealType: MealType) => void;
  onTrackWithExternalAiPress?: (mealType: MealType) => void;
  isAiEnabled?: boolean;
  preselectedMealType?: MealType | null;
  hasSavedMeals?: boolean;
  onTrackFromSavedPress?: (mealType: MealType) => void;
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
  hasSavedMeals = false,
  onTrackFromSavedPress,
}: AddFoodModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const [selectedMeal, setSelectedMeal] = useKeyedState<MealType>(
    () => preselectedMealType ?? mealTypeForHour(new Date().getHours()),
    [visible, preselectedMealType]
  );
  const mealTypes: { label: string; mealType: MealType }[] = [
    { label: t('food.meals.breakfast'), mealType: 'breakfast' },
    { label: t('food.meals.lunch'), mealType: 'lunch' },
    { label: t('food.meals.dinner'), mealType: 'dinner' },
    { label: t('food.meals.snacks'), mealType: 'snack' },
    { label: t('food.meals.other'), mealType: 'other' },
  ];

  return (
    <BottomPopUpMenu
      visible={visible}
      onClose={onClose}
      title={t('food.addFoodModal.title')}
      subtitle={t('food.addFoodModal.subtitle')}
      maxHeight="92%"
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: theme.spacing.padding.xl }}
      >
        <View className="gap-8">
          <View>
            <SectionLabel className="mb-3">{t('food.addFoodModal.trackByMealType')}</SectionLabel>
            <View className="flex-row flex-wrap" style={{ gap: theme.spacing.gap.md }}>
              {mealTypes.map((meal) => (
                <Chip
                  key={meal.mealType}
                  label={meal.label}
                  selected={selectedMeal === meal.mealType}
                  onPress={() => setSelectedMeal(meal.mealType)}
                />
              ))}
            </View>
          </View>

          <View>
            <SectionLabel className="mb-3">{t('food.addFoodModal.trackingMethod')}</SectionLabel>
            <View className="gap-3">
              <ListGroup>
                {onSearchFoodPress ? (
                  <TrackingMethodButton
                    icon={Search}
                    title={t('food.addFoodModal.searchFood.title')}
                    description={t('food.addFoodModal.searchFood.description')}
                    onPress={() => {
                      onSearchFoodPress(selectedMeal);
                      onClose();
                    }}
                  />
                ) : null}
                {onScanBarcodePress ? (
                  <TrackingMethodButton
                    icon={ScanLine}
                    title={t('food.addFoodModal.scanBarcode.title')}
                    description={t('food.addFoodModal.scanBarcode.description')}
                    onPress={() => {
                      onScanBarcodePress(selectedMeal);
                      onClose();
                    }}
                  />
                ) : null}
                {isAiEnabled && onAiCameraPress ? (
                  <TrackingMethodButton
                    icon={Sparkles}
                    title={t('food.addFoodModal.aiCamera.title')}
                    description={t('food.addFoodModal.aiCamera.description')}
                    onPress={() => {
                      onAiCameraPress(selectedMeal);
                      onClose();
                    }}
                  />
                ) : null}
                {onTrackWithExternalAiPress ? (
                  <TrackingMethodButton
                    icon={MessageSquareText}
                    title={t('food.addFoodModal.externalLog.title')}
                    description={t('food.addFoodModal.externalLog.description')}
                    onPress={() => {
                      onTrackWithExternalAiPress(selectedMeal);
                      onClose();
                    }}
                  />
                ) : null}
                {onCreateCustomFoodPress ? (
                  <TrackingMethodButton
                    icon={Edit}
                    title={t('food.addFoodModal.createCustomFood')}
                    description={t('food.addFoodModal.createCustomFoodDescription')}
                    onPress={() => {
                      onCreateCustomFoodPress(selectedMeal);
                      onClose();
                    }}
                  />
                ) : null}
                {onTrackCustomMealPress ? (
                  <TrackingMethodButton
                    icon={UtensilsCrossed}
                    title={t('food.addFoodModal.trackCustomMeal')}
                    description={t('food.addFoodModal.trackCustomMealDescription')}
                    onPress={() => {
                      onTrackCustomMealPress(selectedMeal);
                      onClose();
                    }}
                  />
                ) : null}
                {onQuickTrackMealPress ? (
                  <TrackingMethodButton
                    icon={PlusCircle}
                    title={t('food.addFoodModal.quickTrackMeal')}
                    description={t('food.addFoodModal.quickTrackMealDescription')}
                    onPress={() => {
                      onQuickTrackMealPress(selectedMeal);
                      onClose();
                    }}
                  />
                ) : null}
                {hasSavedMeals && onTrackFromSavedPress ? (
                  <TrackingMethodButton
                    icon={Clock}
                    title={t('food.addFoodModal.trackFromSaved')}
                    description={t('food.addFoodModal.trackFromSavedDescription')}
                    onPress={() => {
                      onTrackFromSavedPress(selectedMeal);
                      onClose();
                    }}
                  />
                ) : null}
              </ListGroup>
            </View>
          </View>
        </View>
      </ScrollView>
    </BottomPopUpMenu>
  );
}
