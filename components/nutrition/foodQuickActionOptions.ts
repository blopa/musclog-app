import {
  Box,
  Clock,
  CookingPot,
  type LucideIcon,
  MessageSquareText,
  Plus,
  PlusCircle,
  ScanBarcode,
  Search,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react-native';

import type { FoodQuickAction } from '@/constants/settings';

export const FOOD_QUICK_ACTION_OPTIONS: Record<
  FoodQuickAction,
  { icon: LucideIcon; titleKey: string; descriptionKey: string; buttonLabelKey?: string }
> = {
  search: {
    icon: Search,
    titleKey: 'food.addFoodModal.searchFood.title',
    descriptionKey: 'food.addFoodModal.searchFood.description',
    buttonLabelKey: 'food.actions.searchFood',
  },
  scan: {
    icon: ScanBarcode,
    titleKey: 'food.addFoodModal.scanBarcode.title',
    descriptionKey: 'food.addFoodModal.scanBarcode.description',
    buttonLabelKey: 'food.actions.scanBarcode',
  },
  ai: {
    icon: Sparkles,
    titleKey: 'food.addFoodModal.aiCamera.title',
    descriptionKey: 'food.addFoodModal.aiCamera.description',
  },
  external: {
    icon: MessageSquareText,
    titleKey: 'food.addFoodModal.externalLog.title',
    descriptionKey: 'food.addFoodModal.externalLog.description',
  },
  custom: {
    icon: Plus,
    titleKey: 'food.addFoodModal.createCustomFood',
    descriptionKey: 'food.addFoodModal.createCustomFoodDescription',
  },
  customMeal: {
    icon: UtensilsCrossed,
    titleKey: 'food.addFoodModal.trackCustomMeal',
    descriptionKey: 'food.addFoodModal.trackCustomMealDescription',
  },
  quick: {
    icon: PlusCircle,
    titleKey: 'food.addFoodModal.quickTrackMeal',
    descriptionKey: 'food.addFoodModal.quickTrackMealDescription',
  },
  batch: {
    icon: Box,
    titleKey: 'meals.prep.logFromBatch',
    descriptionKey: 'meals.prep.logFromBatchDesc',
  },
  planner: {
    icon: CookingPot,
    titleKey: 'meals.prep.planningTitle',
    descriptionKey: 'meals.prep.planningDescription',
  },
  saved: {
    icon: Clock,
    titleKey: 'food.addFoodModal.trackFromSaved',
    descriptionKey: 'food.addFoodModal.trackFromSavedDescription',
  },
  myMeals: {
    icon: UtensilsCrossed,
    titleKey: 'food.actions.myMeals',
    descriptionKey: 'food.actions.myMealsDescription',
  },
};
