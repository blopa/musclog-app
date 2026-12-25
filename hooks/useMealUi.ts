import { useState } from 'react';

import type { AddFoodView } from '@/components/modals/AddFoodModal';
import type Food from '@/database/models/Food';
import { type MealType } from '@/database/models/NutritionLog';
import { closeMenuDialog } from '@/hooks/closeMenuDialog';

type CreateMealItem = { food: Food; amount: number };
type MealDialog = null | 'addFood' | 'menu' | 'createMeal' | 'insights' | 'mergeDuplicates';

type MealLoadingState = {
  insights: boolean;
  mergeDuplicates: boolean;
};

const INITIAL_LOADING: MealLoadingState = {
  insights: false,
  mergeDuplicates: false,
};

export function useMealUi() {
  const [addFoodModalPreselectedMealType, setAddFoodModalPreselectedMealType] =
    useState<MealType | null>(null);
  const [addFoodModalRestoredMealType, setAddFoodModalRestoredMealType] = useState<MealType | null>(
    null
  );
  const [addFoodView, setAddFoodView] = useState<AddFoodView>({ kind: 'all' });
  const [selectedMealType, setSelectedMealType] = useState<MealType | undefined>(undefined);
  const [selectedMealForMenu, setSelectedMealForMenu] = useState<MealType | null>(null);
  const [createMealInitialFoods, setCreateMealInitialFoods] = useState<CreateMealItem[]>([]);
  const [dialog, setDialog] = useState<MealDialog>(null);
  const [loading, setLoading] = useState<MealLoadingState>(INITIAL_LOADING);

  return {
    addFoodModalPreselectedMealType,
    addFoodModalRestoredMealType,
    addFoodView,
    selectedMealType,
    selectedMealForMenu,
    createMealInitialFoods,
    isAddFoodModalVisible: dialog === 'addFood',
    isMealMenuVisible: dialog === 'menu',
    isCreateMealModalVisible: dialog === 'createMeal',
    isMealInsightsVisible: dialog === 'insights',
    isMergeDuplicatesVisible: dialog === 'mergeDuplicates',
    isMealInsightsLoading: loading.insights,
    isMergeDuplicatesLoading: loading.mergeDuplicates,
    handleMealMenuPress: (mealType: MealType) => {
      setSelectedMealForMenu(mealType);
      setDialog('menu');
    },
    handleAddFoodToMeal: (mealType: MealType) => {
      setAddFoodView({ kind: 'all' });
      setAddFoodModalPreselectedMealType(mealType);
      setAddFoodModalRestoredMealType(null);
      setSelectedMealType(mealType);
      setDialog('addFood');
    },
    openAddFoodModal: (mealType: MealType | null = null, view: AddFoodView = { kind: 'all' }) => {
      setAddFoodView(view);
      setAddFoodModalPreselectedMealType(mealType);
      setAddFoodModalRestoredMealType(null);
      setSelectedMealType(mealType ?? undefined);
      setDialog('addFood');
    },
    reopenAddFoodModal: (mealType: MealType) => {
      setAddFoodModalRestoredMealType(mealType);
      setSelectedMealType(mealType);
      setDialog('addFood');
    },
    closeAddFoodModal: () => setDialog(null),
    selectMealType: (mealType: MealType) => setSelectedMealType(mealType),
    clearMealType: () => setSelectedMealType(undefined),
    openMergeDuplicates: () => setDialog('mergeDuplicates'),
    closeMergeDuplicates: () => {
      setDialog(null);
      setLoading((current) => ({ ...current, mergeDuplicates: false }));
    },
    openMealInsights: () => setDialog('insights'),
    closeMealInsights: () => {
      setDialog(null);
      setSelectedMealForMenu(null);
      setLoading((current) => ({ ...current, insights: false }));
    },
    openCreateMeal: (foods: CreateMealItem[]) => {
      setCreateMealInitialFoods(foods);
      setDialog('createMeal');
    },
    closeCreateMeal: () => {
      setDialog(null);
      setCreateMealInitialFoods([]);
    },
    closeMealMenu: (clearSelection = false) => {
      closeMenuDialog(setDialog);
      if (clearSelection) {
        setSelectedMealForMenu(null);
      }
    },
    clearMealSelection: () => setSelectedMealForMenu(null),
    setMergeDuplicatesLoading: (value: boolean) =>
      setLoading((current) => ({ ...current, mergeDuplicates: value })),
    setMealInsightsLoading: (value: boolean) =>
      setLoading((current) => ({ ...current, insights: value })),
  };
}
