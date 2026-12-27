import { useReducer, useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CameraModeMenu } from '@/components/camera/CameraModeButton';
import { MealPhotoDetailsModal } from '@/components/camera/MealPhotoDetailsModal';
import { PhotoChoiceSheet } from '@/components/camera/PhotoChoiceSheet';
import { useHasCamera } from '@/components/CameraView';
import { CycleDaySheet } from '@/components/cycle/CycleDaySheet';
import { CalculationSourcesSheet } from '@/components/health/CalculationSourcesSheet';
import { AddExerciseModal } from '@/components/modals/AddExerciseModal';
import { AddExerciseToSessionModal } from '@/components/modals/AddExerciseToSessionModal';
import { AddFoodItemToMealModal } from '@/components/modals/AddFoodItemToMealModal';
import { AddFoodModal } from '@/components/modals/AddFoodModal';
import { AddMealModal } from '@/components/modals/AddMealModal';
import AddUserMetricEntryModal from '@/components/modals/AddUserMetricEntryModal';
import { AdjustBatchPortionSheet } from '@/components/modals/AdjustBatchPortionSheet';
import { AdvancedSettingsModal } from '@/components/modals/AdvancedSettingsModal';
import { AIBehaviorSettingsModal } from '@/components/modals/AIBehaviorSettingsModal';
import { AiCustomPromptEditModal } from '@/components/modals/AiCustomPromptEditModal';
import { AiCustomPromptsModal } from '@/components/modals/AiCustomPromptsModal';
import { AILabelContextModal } from '@/components/modals/AILabelContextModal';
import { AINotConfiguredModal } from '@/components/modals/AINotConfiguredModal';
import {
  AINutritionTrackingContextModal,
  type NutritionContextValue,
} from '@/components/modals/AINutritionTrackingContextModal';
import { AISettingsModal } from '@/components/modals/AISettingsModal';
import { AssistantFilesSheet } from '@/components/modals/AssistantFilesSheet';
import { BasicSettingsModal } from '@/components/modals/BasicSettingsModal';
import BodyMetricsHistoryModal from '@/components/modals/BodyMetricsHistoryModal';
import { BrowseTemplatesModal } from '@/components/modals/BrowseTemplatesModal';
import { CenteredModal } from '@/components/modals/CenteredModal';
import { CoachModal } from '@/components/modals/CoachModal';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import CreateCustomFoodModal from '@/components/modals/CreateCustomFoodModal';
import CreateExerciseModal from '@/components/modals/CreateExerciseModal';
import { CreateFoodPortionModal } from '@/components/modals/CreateFoodPortionModal';
import { CreateMealModal } from '@/components/modals/CreateMealModal';
import CreateWorkoutModal from '@/components/modals/CreateWorkoutModal';
import { CreateWorkoutOptionsModal } from '@/components/modals/CreateWorkoutOptionsModal';
import { CycleSettingsModal } from '@/components/modals/CycleSettingsModal';
import {
  ExerciseDataModal,
  FoodDataModal,
  FoodPortionDataModal,
  MealDataModal,
  NutritionGoalDataModal,
  NutritionLogModal,
  UserMetricDataModal,
  WorkoutLogDataModal,
  WorkoutTemplateDataModal,
} from '@/components/modals/dataLogModals';
import { DataSettingsModal } from '@/components/modals/DataSettingsModal';
import { DatePickerInput } from '@/components/modals/DatePickerInput';
import { DatePickerModal } from '@/components/modals/DatePickerModal';
import { EditFitnessDetailsModal } from '@/components/modals/EditFitnessDetailsModal';
import EditPastWorkoutDataModal from '@/components/modals/EditPastWorkoutDataModal';
import { EditPersonalInfoModal } from '@/components/modals/EditPersonalInfoModal';
import { EditTemplateExerciseModal } from '@/components/modals/EditTemplateExerciseModal';
import EditWorkoutMetadataModal from '@/components/modals/EditWorkoutMetadataModal';
import { EndWorkoutModal } from '@/components/modals/EndWorkoutModal';
import ExercisesModal from '@/components/modals/ExercisesModal';
import { ExternalFoodLogModal } from '@/components/modals/ExternalFoodLogModal';
import { ExternalMealPlanModal } from '@/components/modals/ExternalMealPlanModal';
import { ExternalWorkoutPlanModal } from '@/components/modals/ExternalWorkoutPlanModal';
import { FilterWorkoutsModal } from '@/components/modals/FilterWorkoutsModal';
import { FoodDayReviewModal } from '@/components/modals/FoodDayReviewModal';
import { FoodMealTrackingDetailsModal } from '@/components/modals/FoodMealTrackingDetailsModal';
import { FoodNotFoundModal } from '@/components/modals/FoodNotFoundModal';
import { FoodSearchModal } from '@/components/modals/FoodSearchModal';
import { FreeSessionExerciseCompleteModal } from '@/components/modals/FreeSessionExerciseCompleteModal';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { GenericEditModal } from '@/components/modals/GenericEditModal';
import GoalsManagementModal from '@/components/modals/GoalsManagementModal';
import { ImportWorkoutsModal } from '@/components/modals/ImportWorkoutsModal';
import { LogMealModal } from '@/components/modals/LogMealModal';
import { MealPlanReviewModal } from '@/components/modals/MealPlanReviewModal';
import { MealPrepModal } from '@/components/modals/MealPrepModal';
import { MoveCopyMealModal } from '@/components/modals/MoveCopyMealModal';
import MyMealsModal from '@/components/modals/MyMealsModal';
import { NotificationsModal } from '@/components/modals/NotificationsModal';
import { NotificationsSettingsModal } from '@/components/modals/NotificationsSettingsModal';
import { NutritionGoals, NutritionGoalsModal } from '@/components/modals/NutritionGoalsModal';
import { PastWorkoutBottomMenu } from '@/components/modals/PastWorkoutBottomMenu';
import PastWorkoutDetailModal from '@/components/modals/PastWorkoutDetailModal';
import { PastWorkoutsHistoryFilterMenu } from '@/components/modals/PastWorkoutsHistoryFilterMenu';
import PastWorkoutsHistoryModal from '@/components/modals/PastWorkoutsHistoryModal';
import { PlannedMealsModal } from '@/components/modals/PlannedMealsModal';
import { PortionSizesPickerModal } from '@/components/modals/PortionSizesPickerModal';
import { PremiumModal } from '@/components/modals/PremiumModal';
import { RecentNutritionHistoryModal } from '@/components/modals/RecentNutritionHistoryModal';
import { ReplaceExerciseModal } from '@/components/modals/ReplaceExerciseModal';
import { RetrospectiveNutritionModal } from '@/components/modals/RetrospectiveNutritionModal';
import { SavedForLaterModal } from '@/components/modals/SavedForLaterModal';
import { ScannedFoodDetailsModal } from '@/components/modals/ScannedFoodDetailsModal';
import { SelectModal } from '@/components/modals/SelectModal';
import { SessionFeedbackModal } from '@/components/modals/SessionFeedbackModal';
import { ShareLinkImportModal } from '@/components/modals/ShareLinkImportModal';
import { SupporterModal } from '@/components/modals/SupporterModal';
import { SwapTemplateExerciseModal } from '@/components/modals/SwapTemplateExerciseModal';
import { ThemePickerModal } from '@/components/modals/ThemePickerModal';
import { ThirdPartyNoticesModal } from '@/components/modals/ThirdPartyNoticesModal';
import { TimePickerInput } from '@/components/modals/TimePickerInput';
import { TimePickerModal } from '@/components/modals/TimePickerModal';
import { UserMenuModal } from '@/components/modals/UserMenuModal';
import ViewExerciseModal from '@/components/modals/ViewExerciseModal';
import { VisualSettingsModal } from '@/components/modals/VisualSettingsModal';
import { WorkoutOptionsModal } from '@/components/modals/WorkoutOptionsModal';
import { WorkoutPlanReviewModal } from '@/components/modals/WorkoutPlanReviewModal';
import { WorkoutSessionHistoryModal } from '@/components/modals/WorkoutSessionHistoryModal';
import WorkoutSessionOverviewModal from '@/components/modals/WorkoutSessionOverviewModal';
import { WorkoutShareSheet, type WorkoutShareTarget } from '@/components/modals/WorkoutShareSheet';
import { type PrepReservation, TODAY } from '@/components/nutrition/mealPrep/mealPrepUi';
import { PlanReviewAddModal } from '@/components/planReview/PlanReviewAddModal';
import { PREMIUM_FIXTURE_STATES } from '@/components/premium/premiumFixtureStates';
import { SUPPORTER_FIXTURE_STATES } from '@/components/supporter/supporterFixtureStates';
import { Button } from '@/components/theme/Button';
import { ZoomableThumbnail } from '@/components/ZoomableThumbnail';
import { useSmartCamera } from '@/context/SmartCameraContext';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import { ExerciseService } from '@/database/services/ExerciseService';
import { type EnrichedWorkoutLogSet, WorkoutService } from '@/database/services/WorkoutService';
import { useDefaultNutritionGoals } from '@/hooks/useDefaultNutritionGoals';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { PremiumFixtureContext } from '@/hooks/usePremium';
import { SupporterFixtureContext } from '@/hooks/useSupporter';
import { useWorkoutTemplates } from '@/hooks/useWorkoutTemplates';
import { formatLocalCalendarDayIso, localDayStartMs } from '@/utils/calendarDate';
import type { GenerateWorkoutPlanResponse } from '@/utils/coachAI';
import type { FoodDayMeal } from '@/utils/foodDayReview';
import {
  EMPTY_MEAL_PHOTO_DRAFT,
  MAX_MEAL_PHOTOS,
  mealPhotoDraftReducer,
} from '@/utils/mealPhotoDraft';
import type { PreparedMealPlan } from '@/utils/nutritionAI';
import {
  type FoodShareEnvelope,
  type MealShareEnvelope,
  MUSCLOG_SHARE_ENVELOPE_VERSION,
  type NutritionDayShareEnvelope,
} from '@/utils/share/shareEnvelope';
import type { TemplateSetDetail } from '@/utils/workout';
import { prepareWorkoutPlan } from '@/utils/workoutAI';

import DayShareFixtureModal from './components/DayShareFixtureModal';

const TEST_WORKOUT_METADATA_NOW = Date.now();

const LOG_MEAL_INGREDIENTS = [
  { name: 'Chicken breast', grams: 150, kcal: 248, protein: 46, carbs: 0, fat: 5.4, fiber: 0 },
  { name: 'Rice', grams: 200, kcal: 260, protein: 5.4, carbs: 55, fat: 0.6, fiber: 0.8 },
];

const SHARE_LINK_FIXTURE_ENVELOPE: MealShareEnvelope = {
  _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
  createdAtMs: TEST_WORKOUT_METADATA_NOW,
  kind: 'meal',
  kindVersion: 1,
  records: {
    food_food_portions: [],
    food_portions: [],
    foods: [
      {
        calories: 130,
        carbs: 28,
        fat: 0.3,
        fiber: 0.4,
        id: 'share-food-rice',
        name: 'Rice',
        protein: 2.7,
      },
      {
        calories: 165,
        carbs: 0,
        fat: 3.6,
        fiber: 0,
        id: 'share-food-chicken',
        name: 'Chicken breast',
        protein: 31,
      },
    ],
    meal_food_portions: [],
    meal_foods: [
      {
        amount: 150,
        food_id: 'share-food-rice',
        id: 'share-meal-food-rice',
        meal_id: 'share-meal',
      },
      {
        amount: 120,
        food_id: 'share-food-chicken',
        id: 'share-meal-food-chicken',
        meal_id: 'share-meal',
      },
    ],
    meals: [{ id: 'share-meal', name: 'Chicken and rice' }],
  },
  rootId: 'share-meal',
  rootTable: 'meals',
  summary: {
    hasImage: false,
    ingredients: [
      { amount: 150, calories: 195, name: 'Rice', unit: 'g' },
      { amount: 120, calories: 198, name: 'Chicken breast', unit: 'g' },
    ],
    name: 'Chicken and rice',
    nutritionBasis: 'per_recipe',
    totals: { calories: 393, carbs: 42, fat: 4.8, fiber: 0.6, protein: 41.2 },
  },
};

const SHARE_LINK_FIXTURE = { key: 1, text: JSON.stringify(SHARE_LINK_FIXTURE_ENVELOPE) };

const SHARE_FOOD_FIXTURE_ENVELOPE: FoodShareEnvelope = {
  _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
  createdAtMs: TEST_WORKOUT_METADATA_NOW,
  kind: 'food',
  kindVersion: 1,
  records: {
    food_food_portions: [
      {
        food_id: 'share-food-skyr',
        food_portion_id: 'share-portion-cup',
        id: 'share-skyr-cup',
        is_default: true,
      },
    ],
    food_portions: [{ gram_weight: 150, id: 'share-portion-cup', name: 'Cup' }],
    foods: [
      {
        brand: 'Arla',
        calories: 63,
        carbs: 4,
        fat: 0.2,
        fiber: 0,
        id: 'share-food-skyr',
        micros_json: JSON.stringify({ sugar: 4, sodium: 0.04 }),
        name: 'Skyr natural',
        nutrition_basis: 'per_100g',
        protein: 11,
      },
    ],
  },
  rootId: 'share-food-skyr',
  rootTable: 'foods',
  summary: {
    brand: 'Arla',
    hasImage: false,
    name: 'Skyr natural',
    nutrients: { calories: 63, carbs: 4, fat: 0.2, fiber: 0, protein: 11 },
    nutritionBasis: 'per_100g',
    portions: [{ gramWeight: 150, isDefault: true, name: 'Cup' }],
  },
};

const SHARE_FOOD_FIXTURE = { key: 2, text: JSON.stringify(SHARE_FOOD_FIXTURE_ENVELOPE) };

const SHARE_DAY_FOODS = [
  { id: 'day-oats', name: 'Rolled oats', per100g: [380, 13, 67, 7, 10] },
  { id: 'day-milk', name: 'Semi-skimmed milk', per100g: [47, 3.4, 4.8, 1.6, 0] },
  { id: 'day-rice', name: 'Rice', per100g: [130, 2.7, 28, 0.3, 0.4] },
  { id: 'day-chicken', name: 'Chicken breast', per100g: [165, 31, 0, 3.6, 0] },
  { id: 'day-banana', name: 'Banana', per100g: [89, 1.1, 23, 0.3, 2.6] },
] as const;

const SHARE_DAY_LOGS = [
  { food: 'day-oats', type: 'breakfast', grams: 60, group: 'day-bowl', meal: 'Oat bowl' },
  { food: 'day-milk', type: 'breakfast', grams: 200, group: 'day-bowl', meal: 'Oat bowl' },
  { food: 'day-rice', type: 'lunch', grams: 180 },
  { food: 'day-chicken', type: 'lunch', grams: 150 },
  { food: 'day-banana', type: 'snack', grams: 120 },
] as const;

const FOOD_DAY_FIXTURE: FoodDayMeal[] = [
  {
    key: '0',
    mealType: 'breakfast',
    time: '08:15',
    ingredients: [
      { name: 'Oats', kcal: 190, protein: 7, carbs: 32, fat: 3, fiber: 5, grams: 50 },
      { name: 'Whole milk', kcal: 122, protein: 6, carbs: 9, fat: 7, grams: 200 },
    ],
  },
  {
    key: '1',
    mealType: 'lunch',
    mealName: 'Grilled chicken thighs with roasted vegetables, brown rice and a yogurt herb sauce',
    ingredients: [
      { name: 'Chicken thigh', kcal: 330, protein: 40, carbs: 0, fat: 18, grams: 160 },
      { name: 'Brown rice', kcal: 220, protein: 5, carbs: 46, fat: 2, fiber: 3, grams: 180 },
      { name: 'Roasted vegetables', kcal: 140, protein: 4, carbs: 18, fat: 6, grams: 200 },
    ],
  },
  {
    key: '2',
    mealType: 'snack',
    ingredients: [{ name: 'Banana', kcal: 105, protein: 1, carbs: 27, fat: 0.4, grams: 118 }],
  },
  {
    key: '3',
    mealType: 'dinner',
    mealName: 'Lentil soup',
    ingredients: [
      { name: 'Lentil soup', kcal: 260, protein: 14, carbs: 40, fat: 5, fiber: 12, grams: 350 },
      { name: 'Sourdough bread', kcal: 160, protein: 5, carbs: 31, fat: 1, grams: 60 },
    ],
  },
];

function shareDayFixture(): NutritionDayShareEnvelope {
  const noon = new Date(TEST_WORKOUT_METADATA_NOW);
  noon.setHours(12, 0, 0, 0);
  const foodById = new Map(
    SHARE_DAY_FOODS.map((food) => {
      const [calories, protein, carbs, fat, fiber] = food.per100g;

      return [food.id as string, { ...food, calories, protein, carbs, fat, fiber }];
    })
  );
  const rows = SHARE_DAY_LOGS.map((log, index) => ({
    log,
    id: `day-log-${index}`,
    food: foodById.get(log.food)!,
  }));

  return {
    _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
    createdAtMs: TEST_WORKOUT_METADATA_NOW,
    kind: 'nutritionDay',
    kindVersion: 1,
    records: {
      foods: [...foodById.values()].map(({ per100g: _, ...food }) => ({
        ...food,
        nutrition_basis: 'per_100g',
      })),
      nutrition_logs: rows.map(({ log, id, food }) => ({
        amount: log.grams,
        date: noon.getTime(),
        food_id: food.id,
        id,
        logged_calories: food.calories,
        logged_carbs: food.carbs,
        logged_fat: food.fat,
        logged_fiber: food.fiber,
        logged_food_name: food.name,
        logged_protein: food.protein,
        snapshot_basis: 'per_100g',
        type: log.type,
        ...('group' in log ? { group_id: log.group, logged_meal_name: log.meal } : {}),
      })),
    },
    summary: {
      dayKey: formatLocalCalendarDayIso(noon),
      entries: rows.map(({ log, food }) => ({
        amount: log.grams,
        calories: (food.calories * log.grams) / 100,
        mealType: log.type,
        name: food.name,
        unit: 'g',
      })),
      totals: rows.reduce(
        (sum, { log, food }) => ({
          calories: sum.calories + (food.calories * log.grams) / 100,
          carbs: sum.carbs + (food.carbs * log.grams) / 100,
          fat: sum.fat + (food.fat * log.grams) / 100,
          fiber: sum.fiber + (food.fiber * log.grams) / 100,
          protein: sum.protein + (food.protein * log.grams) / 100,
        }),
        { calories: 0, carbs: 0, fat: 0, fiber: 0, protein: 0 }
      ),
    },
  };
}

const PLANNED_MEALS_FIXTURE: PrepReservation[] = [
  {
    id: 'fixture-plan-1',
    recipeId: 'fixture-recipe-1',
    name: 'Chicken & Rice Bowl',
    date: TODAY(),
    mealType: 'lunch',
    servings: 1,
    status: 'planned',
  },
  {
    id: 'fixture-plan-2',
    recipeId: 'fixture-recipe-2',
    name: 'Salmon Salad',
    date: TODAY(),
    mealType: 'dinner',
    servings: 1,
    status: 'planned',
  },
];

const MEAL_PHOTO_FIXTURE_URIS = [
  require('@/assets/camera-widget.png'),
  require('@/assets/exercise-fallback.webp'),
  require('@/assets/musclog-icon-fallback.webp'),
].flatMap((asset: unknown) => {
  // Web bundles an image as a URL (or {uri}); native needs resolveAssetSource.
  if (typeof asset === 'string') {
    return [asset];
  }

  if (asset && typeof asset === 'object' && 'uri' in asset && typeof asset.uri === 'string') {
    return [asset.uri];
  }

  const resolved =
    typeof asset === 'number' ? Image.resolveAssetSource?.(asset as number) : undefined;

  return resolved?.uri ? [resolved.uri] : [];
});

const COACH_MEAL_PLAN_FIXTURE: PreparedMealPlan = {
  description: 'High protein, quick to cook',
  meals: [
    {
      name: 'Greek yogurt with berries and oats (Day 1)',
      description: '',
      ingredients: [
        { name: 'Greek yogurt', grams: 200, kcal: 146, protein: 20, carbs: 8, fat: 4 },
        { name: 'Blueberries', grams: 80, kcal: 46, protein: 1, carbs: 10, fat: 0, fiber: 2 },
        { name: 'Rolled oats', grams: 40, kcal: 152, protein: 5, carbs: 24, fat: 3, fiber: 4 },
      ],
    },
    {
      name: 'Chicken rice bowl (Day 1)',
      description: '',
      ingredients: [
        { name: 'Chicken breast', grams: 150, kcal: 248, protein: 46, carbs: 0, fat: 5 },
        { name: 'Cooked rice', grams: 180, kcal: 234, protein: 5, carbs: 50, fat: 1, fiber: 1 },
      ],
    },
    {
      name: 'Salmon with potatoes (Day 2)',
      description: '',
      ingredients: [
        { name: 'Salmon', grams: 140, kcal: 291, protein: 29, carbs: 0, fat: 19 },
        { name: 'Potatoes', grams: 250, kcal: 218, protein: 5, carbs: 43, fat: 0, fiber: 5 },
      ],
    },
  ],
};

const coachExercise = (freeExerciseDbId: string, sets: number, reps: number) => ({
  exerciseId: `fx-${freeExerciseDbId}`,
  sets,
  reps,
  oneRepMaxPercentage: 0,
});

const COACH_WORKOUT_PLAN_FIXTURE: GenerateWorkoutPlanResponse = {
  planTitle: 'Upper and lower split',
  description: 'Two days a week',
  workoutPlan: [
    {
      title: 'Upper body',
      description: '',
      recurringOnWeekDay: 'monday',
      exercises: [
        coachExercise('Barbell_Bench_Press_-_Medium_Grip', 4, 8),
        coachExercise('Seated_Cable_Rows', 3, 10),
        coachExercise('Dumbbell_Shoulder_Press', 3, 10),
      ],
    },
    {
      title: 'Lower body',
      description: '',
      recurringOnWeekDay: 'thursday',
      exercises: [coachExercise('Barbell_Squat', 4, 6), coachExercise('Lying_Leg_Curls', 3, 12)],
    },
  ],
};

export default function ModalsTestScreen() {
  const { cycle } = useMenstrualCycle();
  const { openCamera } = useSmartCamera();
  const hasCamera = useHasCamera();

  const [isNutritionGoalsVisible, setIsNutritionGoalsVisible] = useState(false);
  const { defaults: nutritionGoalsTestDefaults } = useDefaultNutritionGoals();

  const [isBasicSettingsVisible, setIsBasicSettingsVisible] = useState(false);

  const [isEditPersonalInfoVisible, setIsEditPersonalInfoVisible] = useState(false);

  const [isEditFitnessDetailsVisible, setIsEditFitnessDetailsVisible] = useState(false);

  const [isConfirmationVisible, setIsConfirmationVisible] = useState(false);
  const [confirmationVariant, setConfirmationVariant] = useState<
    'default' | 'destructive' | 'primary'
  >('default');

  const [isEndWorkoutVisible, setIsEndWorkoutVisible] = useState(false);

  const [isUserMenuVisible, setIsUserMenuVisible] = useState(false);
  const [isDataSettingsVisible, setIsDataSettingsVisible] = useState(false);
  const [isAppBehaviorSettingsVisible, setIsAppBehaviorSettingsVisible] = useState(false);
  const [isAiSettingsVisible, setIsAiSettingsVisible] = useState(false);
  const [isAiBehaviorVisible, setIsAiBehaviorVisible] = useState(false);
  const [isAiNotConfiguredVisible, setIsAiNotConfiguredVisible] = useState(false);
  const [isFilterWorkoutsVisible, setIsFilterWorkoutsVisible] = useState(false);

  const [isSessionFeedbackVisible, setIsSessionFeedbackVisible] = useState(false);

  const [isFoodDetailsVisible, setIsFoodDetailsVisible] = useState(false);

  const [isNutritionLogVisible, setIsNutritionLogVisible] = useState(false);

  const [isFoodDataVisible, setIsFoodDataVisible] = useState(false);

  const [isAddFoodVisible, setIsAddFoodVisible] = useState(false);

  const [isAddMealVisible, setIsAddMealVisible] = useState(false);
  const [isMyMealsVisible, setIsMyMealsVisible] = useState(false);
  const [isCreateMealVisible, setIsCreateMealVisible] = useState(false);

  const [isFoodSearchVisible, setIsFoodSearchVisible] = useState(false);
  const [isFoodNotFoundVisible, setIsFoodNotFoundVisible] = useState(false);

  const [isNotificationsVisible, setIsNotificationsVisible] = useState(false);

  const [isWorkoutOptionsVisible, setIsWorkoutOptionsVisible] = useState(false);

  const [isWorkoutOverviewVisible, setIsWorkoutOverviewVisible] = useState(false);

  const [isCreateWorkoutOptionsVisible, setIsCreateWorkoutOptionsVisible] = useState(false);
  const [isExternalWorkoutPlanVisible, setIsExternalWorkoutPlanVisible] = useState(false);
  const [isAssistantFilesVisible, setIsAssistantFilesVisible] = useState(false);
  const [workoutShareTarget, setWorkoutShareTarget] = useState<WorkoutShareTarget | null>(null);
  const { templates: shareableTemplates } = useWorkoutTemplates();
  const [isExternalFoodLogVisible, setIsExternalFoodLogVisible] = useState(false);
  const [isFoodDayReviewVisible, setIsFoodDayReviewVisible] = useState(false);
  const [planReviewFixture, setPlanReviewFixture] = useState<'meals' | 'workouts' | null>(null);
  const [templateExerciseFixture, setTemplateExerciseFixture] = useState<
    'edit' | 'swap' | 'add' | null
  >(null);
  const [templateFixtureSets, setTemplateFixtureSets] = useState<TemplateSetDetail[]>([
    { reps: 10, weight: 40, restTimeAfter: 90, setType: 'warmup' },
    { reps: 8, weight: 60, restTimeAfter: 120 },
    { reps: 8, weight: 62.5, restTimeAfter: 120 },
  ]);
  const [mealPrepFixture, setMealPrepFixture] = useState<
    'planner' | 'adjust' | 'import' | 'planned' | null
  >(null);

  const [isThirdPartyNoticesVisible, setIsThirdPartyNoticesVisible] = useState(false);
  const [isShareLinkImportVisible, setIsShareLinkImportVisible] = useState(false);
  const [isShareFoodVisible, setIsShareFoodVisible] = useState(false);
  const [cameraFixture, setCameraFixture] = useState<'choice' | 'modeMenu' | null>(null);
  const [shareDay, setShareDay] = useState<NutritionDayShareEnvelope | null>(null);
  const [isMealPhotoDetailsVisible, setIsMealPhotoDetailsVisible] = useState(false);
  const [mealPhotoDraft, dispatchMealPhotoDraft] = useReducer(mealPhotoDraftReducer, {
    ...EMPTY_MEAL_PHOTO_DRAFT,
    photos: MEAL_PHOTO_FIXTURE_URIS,
    name: 'Chicken and rice',
  });
  const [premiumFixtureId, setPremiumFixtureId] = useState<string | null>(null);
  const [supporterFixtureId, setSupporterFixtureId] = useState<string | null>(null);
  const [sourcesFixtureVisible, setSourcesFixtureVisible] = useState(false);

  const [isReplaceExerciseVisible, setIsReplaceExerciseVisible] = useState(false);

  const [isWorkoutHistoryVisible, setIsWorkoutHistoryVisible] = useState(false);
  const [workoutHistoryData, setWorkoutHistoryData] = useState<{
    workoutLog: WorkoutLog;
    sets: EnrichedWorkoutLogSet[];
    exercises: Exercise[];
  } | null>(null);

  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const [testDatePickerSelection, setTestDatePickerSelection] = useState(() => new Date());

  const [isAddExerciseVisible, setIsAddExerciseVisible] = useState(false);

  const [isAddFoodItemToMealVisible, setIsAddFoodItemToMealVisible] = useState(false);

  const [isCenteredModalVisible, setIsCenteredModalVisible] = useState(false);
  const [isLongCenteredVisible, setIsLongCenteredVisible] = useState(false);
  const [isLongConfirmationVisible, setIsLongConfirmationVisible] = useState(false);

  const [isCoachModalVisible, setIsCoachModalVisible] = useState(false);

  const [isFullScreenModalVisible, setIsFullScreenModalVisible] = useState(false);

  const [isExercisesModalVisible, setIsExercisesModalVisible] = useState(false);

  const [isViewExerciseVisible, setIsViewExerciseVisible] = useState(false);
  const [viewExerciseId, setViewExerciseId] = useState<string | undefined>(undefined);

  const [isCreateExerciseVisible, setIsCreateExerciseVisible] = useState(false);
  const [isNewCustomFoodVisible, setIsNewCustomFoodVisible] = useState(false);
  const [isGoalsManagementVisible, setIsGoalsManagementVisible] = useState(false);
  const [isPastWorkoutsHistoryVisible, setIsPastWorkoutsHistoryVisible] = useState(false);
  const [isBodyMetricsHistoryVisible, setIsBodyMetricsHistoryVisible] = useState(false);
  const [isAddUserMetricEntryVisible, setIsAddUserMetricEntryVisible] = useState(false);
  const [isPastWorkoutDetailVisible, setIsPastWorkoutDetailVisible] = useState(false);
  const [pastWorkoutDetailId, setPastWorkoutDetailId] = useState<string | undefined>(undefined);
  const [isEditWorkoutMetadataVisible, setIsEditWorkoutMetadataVisible] = useState(false);
  const [isEditPastWorkoutDataVisible, setIsEditPastWorkoutDataVisible] = useState(false);
  const [isCreateWorkoutVisible, setIsCreateWorkoutVisible] = useState(false);
  const [isPortionSizesPickerVisible, setIsPortionSizesPickerVisible] = useState(false);
  const [isCreateFoodPortionVisible, setIsCreateFoodPortionVisible] = useState(false);
  const [isBrowseTemplatesVisible, setIsBrowseTemplatesVisible] = useState(false);

  const [isLogMealVisible, setIsLogMealVisible] = useState(false);

  const [isMealDataVisible, setIsMealDataVisible] = useState(false);

  const [isExerciseDataVisible, setIsExerciseDataVisible] = useState(false);

  const [isWorkoutLogDataVisible, setIsWorkoutLogDataVisible] = useState(false);

  const [isWorkoutTemplateDataVisible, setIsWorkoutTemplateDataVisible] = useState(false);

  const [isUserMetricDataVisible, setIsUserMetricDataVisible] = useState(false);

  const [isFoodPortionDataVisible, setIsFoodPortionDataVisible] = useState(false);

  const [isNutritionGoalDataVisible, setIsNutritionGoalDataVisible] = useState(false);

  const [isTimePickerVisible, setIsTimePickerVisible] = useState(false);
  const [selectedTime, setSelectedTime] = useState(new Date());

  const [isFreeSessionExerciseCompleteVisible, setIsFreeSessionExerciseCompleteVisible] =
    useState(false);

  const [isImportWorkoutsVisible, setIsImportWorkoutsVisible] = useState(false);

  const [isRetrospectiveNutritionVisible, setIsRetrospectiveNutritionVisible] = useState(false);

  const [isAiNutritionContextVisible, setIsAiNutritionContextVisible] = useState(false);
  const [aiNutritionContext, setAiNutritionContext] = useState<NutritionContextValue>({
    description: '',
    tags: [],
  });

  const [isAiLabelContextVisible, setIsAiLabelContextVisible] = useState(false);

  const [isAiCustomPromptsVisible, setIsAiCustomPromptsVisible] = useState(false);

  const [isAiCustomPromptEditVisible, setIsAiCustomPromptEditVisible] = useState(false);

  const [isCycleLogVisible, setIsCycleLogVisible] = useState(false);

  const [isCycleSettingsVisible, setIsCycleSettingsVisible] = useState(false);

  const [isGenericEditVisible, setIsGenericEditVisible] = useState(false);

  const [isSelectModalTestVisible, setIsSelectModalTestVisible] = useState(false);
  const [selectModalTestValue, setSelectModalTestValue] = useState('a');

  const [isMoveCopyMealVisible, setIsMoveCopyMealVisible] = useState(false);
  const [moveCopyMode, setMoveCopyMode] = useState<'move' | 'copy' | 'split'>('move');

  const [isNotificationsSettingsVisible, setIsNotificationsSettingsVisible] = useState(false);

  const [isPastWorkoutBottomMenuVisible, setIsPastWorkoutBottomMenuVisible] = useState(false);

  const [isPastWorkoutsFilterVisible, setIsPastWorkoutsFilterVisible] = useState(false);

  const [isRecentNutritionHistoryVisible, setIsRecentNutritionHistoryVisible] = useState(false);

  const [isScannedFoodDetailsVisible, setIsScannedFoodDetailsVisible] = useState(false);

  const [isThemePickerVisible, setIsThemePickerVisible] = useState(false);
  const [isVisualSettingsVisible, setIsVisualSettingsVisible] = useState(false);

  const [isAddExerciseToSessionVisible, setIsAddExerciseToSessionVisible] = useState(false);

  const [isSavedForLaterVisible, setIsSavedForLaterVisible] = useState(false);

  const handleSaveGoals = (goals: NutritionGoals) => {
    console.log('Goals saved:', goals);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg-primary" edges={['top']}>
      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        <View className="px-6 py-6">
          <View className="mb-8">
            <Text className="mb-2 text-3xl font-bold text-text-primary">Modals Test</Text>
            <Text className="text-base text-text-secondary">
              Test various modal components in the app
            </Text>
          </View>

          <View className="mb-6 rounded-control border border-accent-primary/30 bg-bg-card p-4">
            <Text className="mb-1 text-lg font-semibold text-text-primary">
              Native row padding (device QA)
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Use these on a phone to confirm trailing chevrons/checkmarks are not flush to the
              right edge. Includes SelectModal list rows, compact date/time (food details style),
              and Generic Edit with a select field.
            </Text>
            <Button
              label="Open Select Modal (list rows)"
              variant="accent"
              width="full"
              onPress={() => setIsSelectModalTestVisible(true)}
            />
            <Text className="mt-2 text-xs text-text-tertiary">
              Selected: {selectModalTestValue}
            </Text>
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Add Exercise Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for adding an exercise to the current workout.
            </Text>
            <Button
              label="Open Add Exercise Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAddExerciseVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Nutrition Goals Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A comprehensive modal for setting nutrition and body composition goals with
              interactive sliders.
            </Text>
            <Button
              label="Open Nutrition Goals Modal"
              variant="accent"
              width="full"
              onPress={() => setIsNutritionGoalsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Basic Settings Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A comprehensive modal for setting nutrition and body composition goals with
              interactive sliders.
            </Text>
            <Button
              label="Open Basic Settings Modal"
              variant="accent"
              width="full"
              onPress={() => setIsBasicSettingsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Advanced Settings Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Export, import, privacy, and danger zone.
            </Text>
            <Button
              label="Open Data Settings Modal"
              variant="accent"
              width="full"
              onPress={() => setIsDataSettingsVisible(true)}
            />
            <Button
              label="Open App Preferences Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAppBehaviorSettingsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">AI Settings Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Configure AI integrations — model row & custom prompts row (native padding QA).
            </Text>
            <Button
              label="Open AI Settings Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAiSettingsVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open AI Behavior Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAiBehaviorVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open AI Not Configured Modal"
              variant="outline"
              width="full"
              onPress={() => setIsAiNotConfiguredVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Edit Personal Info Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A modal for editing user profile information including avatar, name, email, DOB, and
              gender.
            </Text>
            <Button
              label="Open Edit Personal Info Modal"
              variant="accent"
              width="full"
              onPress={() => setIsEditPersonalInfoVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Edit Fitness Details Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A modal for editing fitness-related details such as units, body stats, goals, and
              lifting experience.
            </Text>
            <Button
              label="Open Edit Fitness Details Modal"
              variant="accent"
              width="full"
              onPress={() => setIsEditFitnessDetailsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Confirmation Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A modal for confirming actions with different variants.
            </Text>
            <View className="flex-row gap-2">
              <Button
                label="Default Variant"
                variant="outline"
                size="sm"
                width="flex-1"
                onPress={() => {
                  setConfirmationVariant('default');
                  setIsConfirmationVisible(true);
                }}
              />
              <Button
                label="Destructive"
                variant="outline"
                size="sm"
                width="flex-1"
                onPress={() => {
                  setConfirmationVariant('destructive');
                  setIsConfirmationVisible(true);
                }}
              />
              <Button
                label="Primary"
                variant="outline"
                size="sm"
                width="flex-1"
                onPress={() => {
                  setConfirmationVariant('primary');
                  setIsConfirmationVisible(true);
                }}
              />
            </View>
            <Button
              label="Open Long Confirmation"
              onPress={() => setIsLongConfirmationVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">End Workout Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for ending a workout session with save/discard options.
            </Text>
            <Button
              label="Open End Workout Modal"
              variant="accent"
              width="full"
              onPress={() => setIsEndWorkoutVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">User Menu Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              User profile menu with navigation options.
            </Text>
            <Button
              label="Open User Menu Modal"
              variant="accent"
              width="full"
              onPress={() => setIsUserMenuVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Session Feedback Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for collecting workout session feedback with rating sliders.
            </Text>
            <Button
              label="Open Session Feedback Modal"
              variant="accent"
              width="full"
              onPress={() => setIsSessionFeedbackVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Food Details Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal displaying detailed food information.
            </Text>
            <Button
              label="Open Food Details Modal"
              variant="accent"
              width="full"
              onPress={() => setIsFoodDetailsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Nutrition Log Data Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing nutrition log entries with search and food item options.
            </Text>
            <Button
              label="Open Nutrition Log Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsNutritionLogVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Food Data Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing your food library (Food model) with search, favorites, and options.
            </Text>
            <Button
              label="Open Food Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsFoodDataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Add Food Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for adding food to a nutrition data with various options.
            </Text>
            <Button
              label="Open Add Food Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAddFoodVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open Meal Prep Modal"
              variant="outline"
              width="full"
              onPress={() => setMealPrepFixture('planner')}
            />
            <View className="h-3" />
            <Button
              label="Open Adjust Batch Portion Sheet"
              variant="outline"
              width="full"
              onPress={() => setMealPrepFixture('adjust')}
            />
            <View className="h-3" />
            <Button
              label="Open External Meal Plan Modal"
              variant="outline"
              width="full"
              onPress={() => setMealPrepFixture('import')}
            />
            <View className="h-3" />
            <Button
              label="Open Planned Meals Modal"
              variant="outline"
              width="full"
              onPress={() => setMealPrepFixture('planned')}
            />
            <View className="h-3" />
            <Button
              label="Open Coach Meal Plan Review Modal"
              variant="outline"
              width="full"
              onPress={() => setPlanReviewFixture('meals')}
            />
            <View className="h-3" />
            <Button
              label="Open Coach Workout Plan Review Modal"
              variant="outline"
              width="full"
              onPress={() => setPlanReviewFixture('workouts')}
            />
            <View className="h-3" />
            <Button
              label="Open External Food Log Modal"
              variant="outline"
              width="full"
              onPress={() => setIsExternalFoodLogVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open Third Party Notices Modal"
              variant="outline"
              width="full"
              onPress={() => setIsThirdPartyNoticesVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open Share Link Import Modal"
              variant="outline"
              width="full"
              onPress={() => setIsShareLinkImportVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open Shared Food Modal"
              variant="outline"
              width="full"
              onPress={() => setIsShareFoodVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open Shared Day Modal"
              variant="outline"
              width="full"
              onPress={() => setShareDay(shareDayFixture())}
            />
            <View className="h-3" />
            <Button
              label="Open Food Day Review Modal"
              variant="outline"
              width="full"
              onPress={() => setIsFoodDayReviewVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Meal Photo Details Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              The sheet after cropping a meal photo: the photos so far and optional questions.
            </Text>
            <Button
              label="Open Meal Photo Details Modal"
              variant="outline"
              width="full"
              onPress={() => setIsMealPhotoDetailsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Premium Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Premium screen in each state (loading, subscription, usage, removed, revoked,
              capacity, offline).
            </Text>
            <Button
              label="Open Premium Modal (Loading)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('loading')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Not Subscribed)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('not-subscribed')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Active)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('active')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Exhausted)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('exhausted')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Removed)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('removed')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Revoked)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('revoked')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (At Capacity)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('at-capacity')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Offline)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('offline')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Waiting For Store)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('store-wait')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Confirming Subscription)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('confirming')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Confirming Slowly)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('confirming-slow')}
            />
            <View className="h-3" />
            <Button
              label="Open Premium Modal (Resetting)"
              variant="outline"
              width="full"
              onPress={() => setPremiumFixtureId('resetting')}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Supporter Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Optional supporter purchases in each state (loading, prices, thank you, pending,
              buying, errors).
            </Text>
            <Button
              label="Open Supporter Modal (Loading)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('loading')}
            />
            <View className="h-3" />
            <Button
              label="Open Supporter Modal (Ready)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('ready')}
            />
            <View className="h-3" />
            <Button
              label="Open Supporter Modal (Long Prices)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('long-prices')}
            />
            <View className="h-3" />
            <Button
              label="Open Supporter Modal (Thank You)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('owned')}
            />
            <View className="h-3" />
            <Button
              label="Open Supporter Modal (Pending)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('pending')}
            />
            <View className="h-3" />
            <Button
              label="Open Supporter Modal (Buying)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('buying')}
            />
            <View className="h-3" />
            <Button
              label="Open Supporter Modal (Offline)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('offline')}
            />
            <View className="h-3" />
            <Button
              label="Open Supporter Modal (Not Allowed)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('not-allowed')}
            />
            <View className="h-3" />
            <Button
              label="Open Supporter Modal (Restore Only)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('restore-only')}
            />
            <View className="h-3" />
            <Button
              label="Open Supporter Modal (Failed)"
              variant="outline"
              width="full"
              onPress={() => setSupporterFixtureId('failed')}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Add Meal Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for creating or generating meals and managing categories.
            </Text>
            <Button
              label="Open Add Meal Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAddMealVisible(true)}
            />
          </View>
          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Create Meal Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for creating a new meal with custom ingredients and macros.
            </Text>
            <Button
              label="Open Create Meal Modal"
              variant="accent"
              width="full"
              onPress={() => setIsCreateMealVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">My Meals Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Preview the My Meals modal used for managing saved meals.
            </Text>
            <Button
              label="Open My Meals Modal"
              variant="accent"
              width="full"
              onPress={() => setIsMyMealsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Food Search Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for searching and selecting food items.
            </Text>
            <Button
              label="Open Food Search Modal"
              variant="accent"
              width="full"
              onPress={() => setIsFoodSearchVisible(true)}
            />
          </View>
          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Food Not Found Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Empty-state modal when food isnt found.
            </Text>
            <Button
              label="Open Food Not Found Modal"
              variant="accent"
              width="full"
              onPress={() => setIsFoodNotFoundVisible(true)}
            />
          </View>
          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Barcode Camera Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Open camera to scan product barcodes.
            </Text>
            <Button
              label="Open Barcode Camera Modal"
              variant="accent"
              width="full"
              onPress={() =>
                openCamera({
                  mode: 'barcode-scan',
                  hideCameraModePicker: true,
                  showBarcodeTextSearch: true,
                  onBarcodeScanned: (data) => console.log('Barcode scanned:', data),
                })
              }
            />
          </View>
          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Notifications Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal displaying app notifications.
            </Text>
            <Button
              label="Open Notifications Modal"
              variant="accent"
              width="full"
              onPress={() => setIsNotificationsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Workout Options Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal with workout-related options and actions.
            </Text>
            <Button
              label="Open Workout Options Modal"
              variant="accent"
              width="full"
              onPress={() => setIsWorkoutOptionsVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open Create Workout Options"
              variant="outline"
              width="full"
              onPress={() => setIsCreateWorkoutOptionsVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open External Workout Plan Modal"
              variant="outline"
              width="full"
              onPress={() => setIsExternalWorkoutPlanVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open Assistant Files Sheet"
              variant="outline"
              width="full"
              onPress={() => setIsAssistantFilesVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open Workout Share Sheet"
              variant="outline"
              width="full"
              onPress={() => {
                const template = shareableTemplates[0];
                if (template) {
                  setWorkoutShareTarget({ kind: 'workout', id: template.id, name: template.name });
                }
              }}
            />
            <View className="h-3" />
            <Button
              label="Open Session Overview"
              variant="outline"
              width="full"
              onPress={() => setIsWorkoutOverviewVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Replace Exercise Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for replacing an exercise in a workout.
            </Text>
            <Button
              label="Open Replace Exercise Modal"
              variant="accent"
              width="full"
              onPress={() => setIsReplaceExerciseVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Workout History Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal displaying workout history and statistics.
            </Text>
            <Button
              label="Open Workout History Modal"
              variant="accent"
              width="full"
              onPress={async () => {
                const logs = await WorkoutService.getWorkoutHistory(undefined, 1);
                if (logs[0]) {
                  const data = await WorkoutService.getWorkoutWithDetails(logs[0].id);
                  setWorkoutHistoryData({
                    workoutLog: data.workoutLog,
                    sets: data.sets,
                    exercises: data.exercises,
                  });
                }

                setIsWorkoutHistoryVisible(true);
              }}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Filter Workouts Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Filter workouts by type, target muscles, and duration.
            </Text>
            <Button
              label="Open Filter Workouts Modal"
              variant="accent"
              width="full"
              onPress={() => setIsFilterWorkoutsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Date Picker Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Default and compact variants (compact matches food details).
            </Text>
            <DatePickerInput
              label="Date (default)"
              selectedDate={testDatePickerSelection}
              onPress={() => setIsDatePickerVisible(true)}
              variant="default"
            />
            <View className="mt-3">
              <TimePickerInput
                label="Time (default)"
                selectedTime={selectedTime}
                onPress={() => setIsTimePickerVisible(true)}
                variant="default"
              />
            </View>
            <View className="mt-4">
              <DatePickerInput
                label="Date (compact)"
                selectedDate={testDatePickerSelection}
                onPress={() => setIsDatePickerVisible(true)}
                variant="compact"
              />
            </View>
            <View className="mt-3">
              <TimePickerInput
                label="Time (compact)"
                selectedTime={selectedTime}
                onPress={() => setIsTimePickerVisible(true)}
                variant="compact"
              />
            </View>
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Add Food Item to Meal Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for adding a specific food item to a meal.
            </Text>
            <Button
              label="Open Add Food Item to Meal Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAddFoodItemToMealVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Centered Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A simple centered modal for displaying information.
            </Text>
            <Button
              label="Open Centered Modal"
              variant="accent"
              width="full"
              onPress={() => setIsCenteredModalVisible(true)}
            />
            <Button
              label="Open Long Centered Modal"
              onPress={() => setIsLongCenteredVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Coach Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for displaying coaching tips and guidance.
            </Text>
            <Button
              label="Open Coach Modal"
              variant="accent"
              width="full"
              onPress={() => setIsCoachModalVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Full Screen Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A modal that takes up the full screen for immersive content.
            </Text>
            <Button
              label="Open Full Screen Modal"
              variant="accent"
              width="full"
              onPress={() => setIsFullScreenModalVisible(true)}
            />
          </View>
          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              New Custom Food Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Custom food form — scroll to Portion sizes for the chevron row (native padding QA).
            </Text>
            <Button
              label="Open New Custom Food Modal"
              variant="accent"
              width="full"
              onPress={() => setIsNewCustomFoodVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Exercises Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A full-screen modal for browsing and selecting exercises from the exercise library
              with search and categorization.
            </Text>
            <Button
              label="Open Exercises Modal"
              variant="accent"
              width="full"
              onPress={() => setIsExercisesModalVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Zoomable Image</Text>
            <ZoomableThumbnail uri="https://picsum.photos/seed/musclog/1200/800">
              <Image
                source={{ uri: 'https://picsum.photos/seed/musclog/1200/800' }}
                style={{ width: 160, height: 107, borderRadius: 12 }}
              />
            </ZoomableThumbnail>
          </View>

          <View className="mb-6">
            <Button
              label="Open View Exercise Modal"
              variant="accent"
              width="full"
              onPress={async () => {
                const exercises = await ExerciseService.getAllExercises();
                setViewExerciseId(exercises[0]?.id);
                setIsViewExerciseVisible(true);
              }}
            />
          </View>

          <View className="mb-6">
            <Button
              label="Open Create Exercise Modal"
              variant="accent"
              width="full"
              onPress={() => setIsCreateExerciseVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Goals Management Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A full-screen modal for viewing and managing goals history and current goals.
            </Text>
            <Button
              label="Open Goals Management Modal"
              variant="accent"
              width="full"
              onPress={() => setIsGoalsManagementVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Past Workouts History Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A full-screen modal displaying past workout history with search and filtering
              capabilities.
            </Text>
            <Button
              label="Open Past Workouts History Modal"
              variant="accent"
              width="full"
              onPress={() => setIsPastWorkoutsHistoryVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Body Metrics History Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A full-screen modal for viewing body metrics history with charts and timeline entries.
            </Text>
            <Button
              label="Open Body Metrics History Modal"
              variant="accent"
              width="full"
              onPress={() => setIsBodyMetricsHistoryVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Add User Metric Entry Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A full-screen modal for adding body metric entries (weight, body fat, height) with
              date, time, and mood selection.
            </Text>
            <Button
              label="Open Add User Metric Entry Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAddUserMetricEntryVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Edit Past Workout Data Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Edit sets and details of a past workout session.
            </Text>
            <Button
              label="Open Edit Past Workout Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsEditPastWorkoutDataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Past Workout Detail Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A full-screen modal displaying detailed workout information including summary stats,
              volume trends, and exercise breakdown with sets.
            </Text>
            <Button
              label="Open Past Workout Detail Modal"
              variant="accent"
              width="full"
              onPress={async () => {
                const logs = await WorkoutService.getWorkoutHistory(undefined, 1);
                setPastWorkoutDetailId(logs[0]?.id);
                setIsPastWorkoutDetailVisible(true);
              }}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Edit Workout Metadata Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for editing workout start time, end time, and total duration.
            </Text>
            <Button
              label="Open Edit Workout Metadata Modal"
              variant="accent"
              width="full"
              onPress={() => setIsEditWorkoutMetadataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Create Workout Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for creating a new workout with exercises, goals, and scheduling options.
            </Text>
            <Button
              label="Open Create Workout Modal"
              variant="accent"
              width="full"
              onPress={() => setIsCreateWorkoutVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Portion Sizes Picker Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for selecting portion sizes with categories for standard, weight, and volume
              units.
            </Text>
            <Button
              label="Open Portion Sizes Picker Modal"
              variant="accent"
              width="full"
              onPress={() => setIsPortionSizesPickerVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Create Food Portion Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for creating custom food portions with name, weight, and icon selection.
            </Text>
            <Button
              label="Open Create Food Portion Modal"
              variant="accent"
              width="full"
              onPress={() => setIsCreateFoodPortionVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Browse Templates Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              A full-screen modal for browsing and selecting workout templates with search and
              category filtering.
            </Text>
            <Button
              label="Open Browse Templates Modal"
              variant="accent"
              width="full"
              onPress={() => setIsBrowseTemplatesVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Log Meal Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for logging a meal with date and meal type selection.
            </Text>
            <Button
              label="Open Log Meal Modal"
              variant="accent"
              width="full"
              onPress={() => setIsLogMealVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Meal Data Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing meal data with search and meal options.
            </Text>
            <Button
              label="Open Meal Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsMealDataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Exercise Data Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing exercise data with search and exercise options.
            </Text>
            <Button
              label="Open Exercise Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsExerciseDataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Workout Log Data Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing workout log data with search and session options.
            </Text>
            <Button
              label="Open Workout Log Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsWorkoutLogDataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Workout Template Data Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing workout template data with search and template options.
            </Text>
            <Button
              label="Open Workout Template Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsWorkoutTemplateDataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              User Metric Data Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing body metric entries (weight, body fat, etc.) with search and
              history.
            </Text>
            <Button
              label="Open User Metric Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsUserMetricDataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Food Portion Data Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing portion sizes (e.g. cup, slice, 100g) with search and options.
            </Text>
            <Button
              label="Open Food Portion Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsFoodPortionDataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Time Picker Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for selecting time with hour and minute controls.
            </Text>
            <Button
              label="Open Time Picker Modal"
              variant="accent"
              width="full"
              onPress={() => setIsTimePickerVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Free Session Exercise Complete Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal displayed when completing an exercise in a free training session with summary
              stats and options.
            </Text>
            <Button
              label="Open Free Session Exercise Complete Modal"
              variant="accent"
              width="full"
              onPress={() => setIsFreeSessionExerciseCompleteVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Nutrition Goal Data Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing nutrition goals history with search and options.
            </Text>
            <Button
              label="Open Nutrition Goal Data Modal"
              variant="accent"
              width="full"
              onPress={() => setIsNutritionGoalDataVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Import Workouts Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for pasting raw workout data to be parsed by AI.
            </Text>
            <Button
              label="Open Import Workouts Modal"
              variant="accent"
              width="full"
              onPress={() => setIsImportWorkoutsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Retrospective Nutrition Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for describing meals in natural language to log nutrition for a past date.
            </Text>
            <Button
              label="Open Retrospective Nutrition Modal"
              variant="accent"
              width="full"
              onPress={() => setIsRetrospectiveNutritionVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              AI Nutrition Tracking Context Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for adding context to AI nutrition tracking like meal description and tags.
            </Text>
            <Button
              label="Open AI Nutrition Context Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAiNutritionContextVisible(true)}
            />
            <View className="h-3" />
            <Button
              label="Open AI Label Context Modal"
              variant="outline"
              width="full"
              onPress={() => setIsAiLabelContextVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              AI Custom Prompts Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing AI custom prompts for different contexts.
            </Text>
            <Button
              label="Open AI Custom Prompts Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAiCustomPromptsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              AI Custom Prompt Edit Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for editing or creating AI custom prompts.
            </Text>
            <Button
              label="Open AI Custom Prompt Edit Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAiCustomPromptEditVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Cycle Log Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for logging menstrual cycle data including flow and symptoms.
            </Text>
            <Button
              label="Open Cycle Log Modal"
              variant="accent"
              width="full"
              onPress={() => setIsCycleLogVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Cycle Settings Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for configuring menstrual cycle settings and goals.
            </Text>
            <Button
              label="Open Cycle Settings Modal"
              variant="accent"
              width="full"
              disabled={!cycle}
              onPress={() => cycle && setIsCycleSettingsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Generic Edit Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Includes a select field (chevron row). Reusable modal for editing various data types.
            </Text>
            <Button
              label="Open Generic Edit Modal"
              variant="accent"
              width="full"
              onPress={() => setIsGenericEditVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Move/Copy Meal Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for moving, copying, or splitting meals to different dates.
            </Text>
            <View className="flex-row gap-2">
              <Button
                label="Move Mode"
                variant="outline"
                size="sm"
                width="flex-1"
                onPress={() => {
                  setMoveCopyMode('move');
                  setIsMoveCopyMealVisible(true);
                }}
              />
              <Button
                label="Copy Mode"
                variant="outline"
                size="sm"
                width="flex-1"
                onPress={() => {
                  setMoveCopyMode('copy');
                  setIsMoveCopyMealVisible(true);
                }}
              />
              <Button
                label="Split Mode"
                variant="outline"
                size="sm"
                width="flex-1"
                onPress={() => {
                  setMoveCopyMode('split');
                  setIsMoveCopyMealVisible(true);
                }}
              />
            </View>
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Notifications Settings Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for configuring notification preferences for workouts, nutrition, and cycle.
            </Text>
            <Button
              label="Open Notifications Settings Modal"
              variant="accent"
              width="full"
              onPress={() => setIsNotificationsSettingsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Past Workout Bottom Menu
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Bottom menu with actions for past workouts like edit, share, delete, and preview.
            </Text>
            <Button
              label="Open Past Workout Bottom Menu"
              variant="accent"
              width="full"
              onPress={() => setIsPastWorkoutBottomMenuVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Past Workouts History Filter Menu
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Filter menu for past workouts with options for type, muscle groups, and date range.
            </Text>
            <Button
              label="Open Past Workouts Filter Menu"
              variant="accent"
              width="full"
              onPress={() => setIsPastWorkoutsFilterVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Recent Nutrition History Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal showing recently used food items for quick selection.
            </Text>
            <Button
              label="Open Recent Nutrition History Modal"
              variant="accent"
              width="full"
              onPress={() => setIsRecentNutritionHistoryVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Scanned Food Details Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal displaying details for scanned barcode products.
            </Text>
            <Button
              label="Open Scanned Food Details Modal"
              variant="accent"
              width="full"
              onPress={() => setIsScannedFoodDetailsVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Smart Camera Modal</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Full-screen camera modal for AI meal scanning and barcode detection.
            </Text>
            <Button
              label="Open Smart Camera Modal"
              variant="accent"
              width="full"
              onPress={() => openCamera({ mode: 'barcode-scan', showBarcodeTextSearch: true })}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Visual Settings Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for customizing navigation bar items and visual preferences.
            </Text>
            <Button
              label="Open Visual Settings Modal"
              variant="accent"
              width="full"
              onPress={() => setIsVisualSettingsVisible(true)}
            />
            <View className="mt-2">
              <Button
                label="Open Theme Picker"
                variant="accent"
                width="full"
                onPress={() => setIsThemePickerVisible(true)}
              />
            </View>
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Saved For Later Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for managing saved for later meals.
            </Text>
            <Button
              label="Open Saved For Later Modal"
              variant="accent"
              width="full"
              onPress={() => setIsSavedForLaterVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Add Exercise To Session Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Modal for adding exercises to an active workout session with sets configuration.
            </Text>
            <Button
              label="Open Add Exercise To Session Modal"
              variant="accent"
              width="full"
              onPress={() => setIsAddExerciseToSessionVisible(true)}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Edit Template Exercise Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Per-set reps, load, rest and set type for one exercise of a workout template.
            </Text>
            <Button
              label="Open Edit Template Exercise Modal"
              variant="accent"
              width="full"
              onPress={() => setTemplateExerciseFixture('edit')}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Swap Template Exercise Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Picks the exercise that replaces one in a workout template.
            </Text>
            <Button
              label="Open Swap Template Exercise Modal"
              variant="accent"
              width="full"
              onPress={() => setTemplateExerciseFixture('swap')}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Plan Review Add Modal
            </Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Names a new workout in a plan review and picks its first exercise.
            </Text>
            <Button
              label="Open Plan Review Add Modal"
              variant="accent"
              width="full"
              onPress={() => setTemplateExerciseFixture('add')}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Photo Choice Sheet</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Asks what a camera photo shows when the app cannot tell.
            </Text>
            <Button
              label="Open Photo Choice Sheet"
              variant="accent"
              width="full"
              onPress={() => setCameraFixture('choice')}
            />
          </View>

          <View className="mb-6">
            <Text className="mb-2 text-lg font-semibold text-text-primary">Camera Mode Menu</Text>
            <Text className="mb-4 text-sm text-text-secondary">
              Overrides what the all-in-one camera reads.
            </Text>
            <Button
              label="Open Camera Mode Menu"
              variant="accent"
              width="full"
              onPress={() => setCameraFixture('modeMenu')}
            />
          </View>

          <View>
            <Text className="mb-2 text-lg font-semibold text-text-primary">
              Calculation Sources
            </Text>
            <Button
              label="Open Calculation Sources Sheet"
              variant="accent"
              width="full"
              onPress={() => setSourcesFixtureVisible(true)}
            />
          </View>

          <View className="h-8" />
        </View>
      </ScrollView>

      <CalculationSourcesSheet
        visible={sourcesFixtureVisible}
        onClose={() => setSourcesFixtureVisible(false)}
      />

      {cameraFixture === 'choice' ? (
        <PhotoChoiceSheet
          visible
          reason={{ kind: 'unsure' }}
          canReadLabel
          canReadMeal={false}
          onReadLabel={() => setCameraFixture(null)}
          onReadMeal={() => setCameraFixture(null)}
          onTypeBarcode={() => setCameraFixture(null)}
          onSearchFood={() => setCameraFixture(null)}
          onCreateFood={() => setCameraFixture(null)}
          onRetake={() => setCameraFixture(null)}
          onOpenAiSettings={() => setCameraFixture(null)}
          onClose={() => setCameraFixture(null)}
        />
      ) : null}

      {cameraFixture === 'modeMenu' ? (
        <CameraModeMenu
          visible
          selection="auto"
          canReadLabel
          canReadMeal
          onSelect={() => setCameraFixture(null)}
          onClose={() => setCameraFixture(null)}
        />
      ) : null}

      {templateExerciseFixture === 'edit' ? (
        <EditTemplateExerciseModal
          visible
          exerciseName="Bench Press"
          metadata={{
            exerciseId: 'fx-Barbell_Bench_Press_-_Medium_Grip',
            sets: templateFixtureSets,
            isBodyweight: false,
          }}
          units="metric"
          onChangeSets={setTemplateFixtureSets}
          onChangeProgression={() => undefined}
          onSwap={() => undefined}
          onRemove={() => setTemplateExerciseFixture(null)}
          onClose={() => setTemplateExerciseFixture(null)}
        />
      ) : null}
      {templateExerciseFixture === 'swap' ? (
        <SwapTemplateExerciseModal
          visible
          currentExerciseId="fx-Barbell_Bench_Press_-_Medium_Grip"
          onSwap={() => undefined}
          onClose={() => setTemplateExerciseFixture(null)}
        />
      ) : null}
      {templateExerciseFixture === 'add' ? (
        <PlanReviewAddModal
          workoutIndex={null}
          defaultName="Day 1"
          onAdd={() => undefined}
          onClose={() => setTemplateExerciseFixture(null)}
        />
      ) : null}

      <BasicSettingsModal
        visible={isBasicSettingsVisible}
        onClose={() => setIsBasicSettingsVisible(false)}
      />

      <DataSettingsModal
        visible={isDataSettingsVisible}
        onClose={() => setIsDataSettingsVisible(false)}
      />

      <AdvancedSettingsModal
        visible={isAppBehaviorSettingsVisible}
        onClose={() => setIsAppBehaviorSettingsVisible(false)}
      />

      <NutritionGoalsModal
        visible={isNutritionGoalsVisible}
        onClose={() => setIsNutritionGoalsVisible(false)}
        onSave={handleSaveGoals}
        initialGoals={nutritionGoalsTestDefaults}
      />

      <EditPersonalInfoModal
        visible={isEditPersonalInfoVisible}
        onClose={() => setIsEditPersonalInfoVisible(false)}
        onSave={(data) => {
          console.log('Personal info saved:', data);
        }}
      />

      <EditFitnessDetailsModal
        visible={isEditFitnessDetailsVisible}
        onClose={() => setIsEditFitnessDetailsVisible(false)}
        onSave={(data) => {
          console.log('Fitness details saved:', data);
        }}
      />

      <ConfirmationModal
        visible={isConfirmationVisible}
        onClose={() => setIsConfirmationVisible(false)}
        onConfirm={() => {
          console.log('Confirmed!');
        }}
        title="Confirm Action"
        message="Are you sure you want to proceed with this action?"
        confirmLabel="Confirm"
        cancelLabel="Cancel"
        variant={confirmationVariant}
      />
      <ConfirmationModal
        visible={isLongConfirmationVisible}
        onClose={() => setIsLongConfirmationVisible(false)}
        onConfirm={() => {}}
        title="Long confirmation"
        message={'Long message. '.repeat(200)}
        confirmLabel="Confirm long"
        scrollable
      />

      <EndWorkoutModal
        visible={isEndWorkoutVisible}
        onClose={() => setIsEndWorkoutVisible(false)}
        onFinishAndSave={() => {
          console.log('Workout saved');
        }}
        onFinishAndDiscard={() => {
          console.log('Workout discarded');
        }}
      />

      <UserMenuModal
        visible={isUserMenuVisible}
        onClose={() => setIsUserMenuVisible(false)}
        user={{
          name: 'John Doe',
          avatar: { uri: 'https://via.placeholder.com/100' },
        }}
        onProfilePress={() => {
          console.log('Profile pressed');
          setIsUserMenuVisible(false);
        }}
        onSettingsPress={() => {
          console.log('Settings pressed');
          setIsUserMenuVisible(false);
        }}
        onProgressPress={() => {
          console.log('Progress pressed');
          setIsUserMenuVisible(false);
        }}
      />

      <SessionFeedbackModal
        visible={isSessionFeedbackVisible}
        onClose={() => setIsSessionFeedbackVisible(false)}
        onSubmit={(data) => {
          console.log('Feedback submitted:', data);
        }}
      />

      <FoodMealTrackingDetailsModal
        visible={isFoodDetailsVisible}
        onClose={() => setIsFoodDetailsVisible(false)}
        lookup={{
          kind: 'barcode',
          barcode: '3017620425035',
          onNotFound: () => setIsFoodDetailsVisible(false),
        }}
      />

      <NutritionLogModal
        visible={isNutritionLogVisible}
        onClose={() => setIsNutritionLogVisible(false)}
      />

      <FoodDataModal visible={isFoodDataVisible} onClose={() => setIsFoodDataVisible(false)} />

      {planReviewFixture === 'meals' ? (
        <MealPlanReviewModal
          draft={COACH_MEAL_PLAN_FIXTURE}
          onClose={() => setPlanReviewFixture(null)}
          onSave={async () => undefined}
        />
      ) : null}
      {planReviewFixture === 'workouts' ? (
        <WorkoutPlanReviewModal
          source={COACH_WORKOUT_PLAN_FIXTURE}
          prepare={prepareWorkoutPlan}
          onClose={() => setPlanReviewFixture(null)}
          onSave={async () => undefined}
        />
      ) : null}

      {mealPrepFixture === 'planner' ? (
        <MealPrepModal onClose={() => setMealPrepFixture(null)} />
      ) : null}
      {mealPrepFixture === 'adjust' ? (
        <AdjustBatchPortionSheet
          initialServings={0.75}
          onClose={() => setMealPrepFixture(null)}
          onSave={async () => setMealPrepFixture(null)}
        />
      ) : null}
      {mealPrepFixture === 'import' ? (
        <ExternalMealPlanModal visible onClose={() => setMealPrepFixture(null)} />
      ) : null}
      {mealPrepFixture === 'planned' ? (
        <PlannedMealsModal
          visible
          date={TODAY()}
          meals={PLANNED_MEALS_FIXTURE}
          onClose={() => setMealPrepFixture(null)}
          onLog={() => setMealPrepFixture(null)}
          onOpenPlanner={() => setMealPrepFixture(null)}
        />
      ) : null}

      <ExternalFoodLogModal
        visible={isExternalFoodLogVisible}
        onClose={() => setIsExternalFoodLogVisible(false)}
        logDate={new Date()}
      />

      {isFoodDayReviewVisible ? (
        <FoodDayReviewModal
          meals={FOOD_DAY_FIXTURE}
          initialDate={new Date()}
          onClose={() => setIsFoodDayReviewVisible(false)}
          onSave={async () => {}}
        />
      ) : null}

      <ShareLinkImportModal
        visible={isShareLinkImportVisible}
        onClose={() => setIsShareLinkImportVisible(false)}
        incoming={isShareLinkImportVisible ? SHARE_LINK_FIXTURE : null}
      />

      <ShareLinkImportModal
        visible={isShareFoodVisible}
        onClose={() => setIsShareFoodVisible(false)}
        incoming={isShareFoodVisible ? SHARE_FOOD_FIXTURE : null}
      />

      {shareDay ? (
        <DayShareFixtureModal envelope={shareDay} onClose={() => setShareDay(null)} />
      ) : null}

      <PremiumFixtureContext.Provider
        value={
          premiumFixtureId === null
            ? null
            : (PREMIUM_FIXTURE_STATES.find((state) => state.id === premiumFixtureId)?.build() ??
              null)
        }
      >
        <PremiumModal
          visible={premiumFixtureId !== null}
          onClose={() => setPremiumFixtureId(null)}
        />
      </PremiumFixtureContext.Provider>

      <SupporterFixtureContext.Provider
        value={
          supporterFixtureId === null
            ? null
            : (SUPPORTER_FIXTURE_STATES.find((state) => state.id === supporterFixtureId)?.build() ??
              null)
        }
      >
        <SupporterModal
          visible={supporterFixtureId !== null}
          onClose={() => setSupporterFixtureId(null)}
        />
      </SupporterFixtureContext.Provider>

      <AddFoodModal
        visible={isAddFoodVisible}
        onClose={() => setIsAddFoodVisible(false)}
        onTrackWithExternalAiPress={() => setIsExternalFoodLogVisible(true)}
        onAiCameraPress={
          hasCamera
            ? () => {
                console.log('AI Camera pressed');
              }
            : undefined
        }
        onScanBarcodePress={
          hasCamera
            ? () => openCamera({ mode: 'barcode-scan', hideCameraModePicker: true })
            : undefined
        }
        onSearchFoodPress={() => {
          console.log('Search food pressed');
        }}
        onCreateCustomFoodPress={() => {
          console.log('Create custom food pressed');
        }}
      />

      <AddMealModal
        visible={isAddMealVisible}
        onClose={() => setIsAddMealVisible(false)}
        onCreateMeal={() => {
          setIsAddMealVisible(false);
          setTimeout(() => setIsCreateMealVisible(true), 300);
        }}
        onGenerateMealAI={() => console.log('Generate meal with AI pressed')}
        onManageCategories={() => console.log('Manage categories pressed')}
      />
      <CreateMealModal
        visible={isCreateMealVisible}
        onClose={() => setIsCreateMealVisible(false)}
      />

      <MyMealsModal visible={isMyMealsVisible} onClose={() => setIsMyMealsVisible(false)} />

      <FoodSearchModal
        visible={isFoodSearchVisible}
        onClose={() => setIsFoodSearchVisible(false)}
        mealType="breakfast"
        onCreatePress={() => {
          console.log('Create pressed');
        }}
        onBarcodeScanPress={
          hasCamera
            ? () => {
                console.log('Barcode scan pressed');
              }
            : undefined
        }
        onFoodSelect={(food) => {
          console.log('Food selected:', food);
        }}
      />

      <FoodNotFoundModal
        visible={isFoodNotFoundVisible}
        onClose={() => setIsFoodNotFoundVisible(false)}
        kind="notFound"
        barcode="8712100325953"
        onReadLabel={() => console.log('Read label pressed')}
        onSearchByName={() => console.log('Search by name pressed')}
        onCreateCustom={() => {
          console.log('Create custom food pressed from not-found');
          setIsFoodNotFoundVisible(false);
          setIsNewCustomFoodVisible(true);
        }}
      />

      <NotificationsModal
        visible={isNotificationsVisible}
        onClose={() => setIsNotificationsVisible(false)}
        onClearAll={() => {
          console.log('Clear all notifications');
        }}
      />

      <WorkoutOptionsModal
        visible={isWorkoutOptionsVisible}
        onClose={() => setIsWorkoutOptionsVisible(false)}
        onPreviewWorkout={() => {
          console.log('Preview workout');
        }}
        onWorkoutSettings={() => {
          console.log('Workout settings');
        }}
        onEndWorkout={() => {
          console.log('End workout');
        }}
      />

      <CreateWorkoutOptionsModal
        visible={isCreateWorkoutOptionsVisible}
        onClose={() => setIsCreateWorkoutOptionsVisible(false)}
        onGenerateWithAi={() => {
          console.log('Generate with AI pressed');
          setIsCreateWorkoutOptionsVisible(false);
        }}
        onCreateEmptyTemplate={() => {
          console.log('Create empty template pressed');
          setIsCreateWorkoutOptionsVisible(false);
        }}
        onBrowseTemplates={() => {
          console.log('Browse templates pressed');
          setIsCreateWorkoutOptionsVisible(false);
        }}
        onBuildWithExternalAi={() => {
          setIsCreateWorkoutOptionsVisible(false);
          setIsExternalWorkoutPlanVisible(true);
        }}
      />

      <ExternalWorkoutPlanModal
        visible={isExternalWorkoutPlanVisible}
        onClose={() => setIsExternalWorkoutPlanVisible(false)}
      />

      <AssistantFilesSheet
        visible={isAssistantFilesVisible}
        onClose={() => setIsAssistantFilesVisible(false)}
      />

      {workoutShareTarget ? (
        <WorkoutShareSheet
          target={workoutShareTarget}
          onClose={() => setWorkoutShareTarget(null)}
        />
      ) : null}

      <ReplaceExerciseModal
        visible={isReplaceExerciseVisible}
        onClose={() => setIsReplaceExerciseVisible(false)}
        onReplace={(exercise, outcome) => {
          console.log('Exercise replaced:', exercise, outcome);
        }}
      />

      <WorkoutSessionHistoryModal
        visible={isWorkoutHistoryVisible}
        onClose={() => {
          setIsWorkoutHistoryVisible(false);
          setWorkoutHistoryData(null);
        }}
        workoutLog={workoutHistoryData?.workoutLog ?? null}
        sets={workoutHistoryData?.sets ?? []}
        exercises={workoutHistoryData?.exercises ?? []}
        currentSetOrder={null}
        shouldShowTimer={false}
      />

      <WorkoutSessionOverviewModal
        visible={isWorkoutOverviewVisible}
        onClose={() => setIsWorkoutOverviewVisible(false)}
        workoutLogId={undefined}
        onStartWorkout={() => {
          console.log('Start workout pressed');
          setIsWorkoutOverviewVisible(false);
        }}
        onResumeSession={() => {
          console.log('Resume session pressed');
          setIsWorkoutOverviewVisible(false);
        }}
        onSelectExercise={(exerciseId) => {
          console.log('Selected exercise:', exerciseId);
        }}
        onCancelWorkout={() => {
          console.log('Cancel workout pressed');
          setIsWorkoutOverviewVisible(false);
        }}
        onFinishWorkout={() => {
          console.log('Finish workout pressed');
          setIsWorkoutOverviewVisible(false);
        }}
      />

      <DatePickerModal
        visible={isDatePickerVisible}
        onClose={() => setIsDatePickerVisible(false)}
        onDateSelect={(date) => {
          console.log('Date selected:', date);
          setTestDatePickerSelection(date);
        }}
        selectedDate={testDatePickerSelection}
      />

      <AddExerciseModal
        visible={isAddExerciseVisible}
        onClose={() => setIsAddExerciseVisible(false)}
        onAddExercise={(data) => {
          console.log('Exercise added:', data);
          setIsAddExerciseVisible(false);
        }}
      />

      <ThirdPartyNoticesModal
        visible={isThirdPartyNoticesVisible}
        onClose={() => setIsThirdPartyNoticesVisible(false)}
      />

      <AISettingsModal
        visible={isAiSettingsVisible}
        onClose={() => setIsAiSettingsVisible(false)}
      />

      <AIBehaviorSettingsModal
        visible={isAiBehaviorVisible}
        onClose={() => setIsAiBehaviorVisible(false)}
      />

      <AINotConfiguredModal
        visible={isAiNotConfiguredVisible}
        onClose={() => setIsAiNotConfiguredVisible(false)}
        onOpenAISettings={() => setIsAiSettingsVisible(true)}
      />

      <FilterWorkoutsModal
        visible={isFilterWorkoutsVisible}
        onClose={() => setIsFilterWorkoutsVisible(false)}
        onApplyFilters={(filters) => console.log('Applied filters:', filters)}
        onClearFilters={() => console.log('Cleared filters')}
      />

      <AddFoodItemToMealModal
        visible={isAddFoodItemToMealVisible}
        onClose={() => setIsAddFoodItemToMealVisible(false)}
        onAddFoods={(foods) => console.log('Food items added to meal:', foods)}
      />

      <CenteredModal
        visible={isCenteredModalVisible}
        onClose={() => setIsCenteredModalVisible(false)}
        title="Centered Modal"
        subtitle="This is a centered modal."
        footer={<Text>Footer content here</Text>}
      >
        <Text>Centered modal content goes here.</Text>
      </CenteredModal>
      <CenteredModal
        visible={isLongCenteredVisible}
        onClose={() => setIsLongCenteredVisible(false)}
        title="Long centered"
        footer={<Text>Long footer</Text>}
        scrollable
      >
        <Text>{'Long content. '.repeat(200)}</Text>
      </CenteredModal>

      <CoachModal
        visible={isCoachModalVisible}
        onClose={() => setIsCoachModalVisible(false)}
        onOpenMyMeals={() => {
          setIsCoachModalVisible(false);
          setIsMyMealsVisible(true);
        }}
      />

      <FullScreenModal
        visible={isFullScreenModalVisible}
        onClose={() => setIsFullScreenModalVisible(false)}
        title="Full Screen Modal"
        subtitle="Subtitle for full screen modal"
        footer={<Text>Footer content for full screen modal</Text>}
      >
        <Text>Full screen modal content goes here.</Text>
      </FullScreenModal>

      <ExercisesModal
        visible={isExercisesModalVisible}
        onClose={() => setIsExercisesModalVisible(false)}
      />

      <ViewExerciseModal
        visible={isViewExerciseVisible}
        onClose={() => setIsViewExerciseVisible(false)}
        exerciseId={viewExerciseId}
      />

      <CreateExerciseModal
        visible={isCreateExerciseVisible}
        onClose={() => setIsCreateExerciseVisible(false)}
      />
      <CreateCustomFoodModal
        visible={isNewCustomFoodVisible}
        onClose={() => setIsNewCustomFoodVisible(false)}
        onSave={(data) => console.log('New custom food saved:', data)}
      />

      <GoalsManagementModal
        visible={isGoalsManagementVisible}
        onClose={() => setIsGoalsManagementVisible(false)}
        tab="nutrition"
      />

      <PastWorkoutsHistoryModal
        visible={isPastWorkoutsHistoryVisible}
        onClose={() => setIsPastWorkoutsHistoryVisible(false)}
      />

      <BodyMetricsHistoryModal
        visible={isBodyMetricsHistoryVisible}
        onClose={() => setIsBodyMetricsHistoryVisible(false)}
      />

      <AddUserMetricEntryModal
        visible={isAddUserMetricEntryVisible}
        onClose={() => setIsAddUserMetricEntryVisible(false)}
      />

      <EditPastWorkoutDataModal
        visible={isEditPastWorkoutDataVisible}
        onClose={() => setIsEditPastWorkoutDataVisible(false)}
        onSave={() => {
          console.log('Edit past workout data saved');
          setIsEditPastWorkoutDataVisible(false);
        }}
        workoutId={'test-workout-id'}
        exerciseId={'test-exercise-id'}
        initialSets={[
          {
            id: '1',
            weight: 100,
            reps: 10,
            partialReps: 0,
            rest: 60,
            repsInReserve: 2,
            isPR: true,
          },
          {
            id: '2',
            weight: 100,
            reps: 8,
            partialReps: 0,
            rest: 60,
            repsInReserve: 1,
          },
        ]}
      />

      <PastWorkoutDetailModal
        visible={isPastWorkoutDetailVisible}
        workoutId={pastWorkoutDetailId}
        onClose={() => {
          setIsPastWorkoutDetailVisible(false);
          setPastWorkoutDetailId(undefined);
        }}
      />

      <EditWorkoutMetadataModal
        visible={isEditWorkoutMetadataVisible}
        onClose={() => setIsEditWorkoutMetadataVisible(false)}
        initialStartedAt={TEST_WORKOUT_METADATA_NOW - 3600000}
        initialCompletedAt={TEST_WORKOUT_METADATA_NOW}
        onSave={(data) => {
          console.log('Metadata saved:', data);
          setIsEditWorkoutMetadataVisible(false);
        }}
      />

      <CreateWorkoutModal
        visible={isCreateWorkoutVisible}
        onClose={() => setIsCreateWorkoutVisible(false)}
      />

      <PortionSizesPickerModal
        visible={isPortionSizesPickerVisible}
        onClose={() => setIsPortionSizesPickerVisible(false)}
        onConfirm={(selectedIds) => {
          console.log('Selected portion sizes:', selectedIds);
        }}
        selectedIds={['grams', 'cups']}
      />

      <CreateFoodPortionModal
        visible={isCreateFoodPortionVisible}
        onClose={() => setIsCreateFoodPortionVisible(false)}
        onCreatePortion={(portion) => {
          console.log('Food portion created:', portion);
        }}
      />

      <BrowseTemplatesModal
        visible={isBrowseTemplatesVisible}
        onClose={() => setIsBrowseTemplatesVisible(false)}
        onTemplateSelect={(template) => {
          console.log('Template selected:', template);
        }}
      />

      {isLogMealVisible ? (
        <LogMealModal
          onClose={() => setIsLogMealVisible(false)}
          mealName="Chicken & Rice Bowl"
          initialMealType="lunch"
          ingredients={LOG_MEAL_INGREDIENTS}
          onSubmit={(data) => {
            console.log('Meal logged:', data);
          }}
        />
      ) : null}

      <MealDataModal visible={isMealDataVisible} onClose={() => setIsMealDataVisible(false)} />

      <ExerciseDataModal
        visible={isExerciseDataVisible}
        onClose={() => setIsExerciseDataVisible(false)}
      />

      <WorkoutLogDataModal
        visible={isWorkoutLogDataVisible}
        onClose={() => setIsWorkoutLogDataVisible(false)}
      />

      <WorkoutTemplateDataModal
        visible={isWorkoutTemplateDataVisible}
        onClose={() => setIsWorkoutTemplateDataVisible(false)}
      />

      <UserMetricDataModal
        visible={isUserMetricDataVisible}
        onClose={() => setIsUserMetricDataVisible(false)}
      />

      <FoodPortionDataModal
        visible={isFoodPortionDataVisible}
        onClose={() => setIsFoodPortionDataVisible(false)}
      />

      <NutritionGoalDataModal
        visible={isNutritionGoalDataVisible}
        onClose={() => setIsNutritionGoalDataVisible(false)}
      />

      <TimePickerModal
        visible={isTimePickerVisible}
        onClose={() => setIsTimePickerVisible(false)}
        selectedTime={selectedTime}
        title="Select Time"
        onTimeSelect={(time) => {
          console.log('Time selected:', time);
          setSelectedTime(time);
        }}
      />

      <FreeSessionExerciseCompleteModal
        visible={isFreeSessionExerciseCompleteVisible}
        onClose={() => setIsFreeSessionExerciseCompleteVisible(false)}
        exerciseName="Bench Press"
        exerciseId="test-exercise-id"
        sets={
          [
            {
              id: '1',
              logExerciseId: 'test-log-exercise-id',
              exerciseId: 'test-exercise-id',
              reps: 10,
              weight: 80,
              difficultyLevel: 8,
              completionStatus: 'performed',
            },
            {
              id: '2',
              logExerciseId: 'test-log-exercise-id',
              exerciseId: 'test-exercise-id',
              reps: 8,
              weight: 85,
              difficultyLevel: 9,
              completionStatus: 'performed',
            },
          ] as EnrichedWorkoutLogSet[]
        }
        units="metric"
        onAddNextExercise={() => console.log('Add next exercise pressed')}
        onFinishWorkout={() => console.log('Finish workout pressed')}
        isFinishing={false}
      />
      <ImportWorkoutsModal
        visible={isImportWorkoutsVisible}
        onClose={() => setIsImportWorkoutsVisible(false)}
        onParsed={() => {}}
      />

      <RetrospectiveNutritionModal
        visible={isRetrospectiveNutritionVisible}
        onClose={() => setIsRetrospectiveNutritionVisible(false)}
        targetDate={new Date()}
      />

      <MealPhotoDetailsModal
        visible={isMealPhotoDetailsVisible}
        draft={mealPhotoDraft}
        dispatch={dispatchMealPhotoDraft}
        photoLimit={MAX_MEAL_PHOTOS}
        onAddPhoto={() =>
          dispatchMealPhotoDraft({
            type: 'addPhoto',
            uri: `${MEAL_PHOTO_FIXTURE_URIS[0]}?extra=${mealPhotoDraft.photos.length}`,
            limit: MAX_MEAL_PHOTOS,
          })
        }
        onEstimate={() => setIsMealPhotoDetailsVisible(false)}
        onDiscard={() => setIsMealPhotoDetailsVisible(false)}
      />

      <AINutritionTrackingContextModal
        visible={isAiNutritionContextVisible}
        onClose={() => setIsAiNutritionContextVisible(false)}
        value={aiNutritionContext}
        onChange={setAiNutritionContext}
        onApply={(context) => console.log('AI context applied:', context)}
      />

      <AILabelContextModal
        visible={isAiLabelContextVisible}
        onClose={() => setIsAiLabelContextVisible(false)}
        onApply={(note) => console.log('AI label note applied:', note)}
        labelEnergy={{ unit: 'kcal', onChange: (unit) => console.log('Label energy unit:', unit) }}
      />

      <AiCustomPromptsModal
        visible={isAiCustomPromptsVisible}
        onClose={() => setIsAiCustomPromptsVisible(false)}
      />

      <AiCustomPromptEditModal
        visible={isAiCustomPromptEditVisible}
        onClose={() => setIsAiCustomPromptEditVisible(false)}
      />

      <CycleDaySheet
        key={isCycleLogVisible ? 'cycle-log-open' : 'cycle-log-closed'}
        visible={isCycleLogVisible}
        onClose={() => setIsCycleLogVisible(false)}
        day={localDayStartMs(new Date())}
      />

      <CycleSettingsModal
        visible={isCycleSettingsVisible}
        onClose={() => setIsCycleSettingsVisible(false)}
      />

      <GenericEditModal
        visible={isGenericEditVisible}
        onClose={() => setIsGenericEditVisible(false)}
        title="Generic Edit Modal"
        fields={[
          { key: 'name', label: 'Name', type: 'text', required: true },
          {
            key: 'category',
            label: 'Category',
            type: 'select',
            options: [
              { value: 'a', label: 'Option A' },
              { value: 'b', label: 'Option B' },
              { value: 'c', label: 'Option C' },
            ],
          },
          { key: 'amount', label: 'Amount', type: 'number', required: true },
          { key: 'active', label: 'Active', type: 'boolean' },
        ]}
        initialValues={{ name: 'Test', category: 'a', amount: 100, active: true }}
        onSave={async (values) => {
          console.log('Generic edit saved:', values);
          setIsGenericEditVisible(false);
        }}
      />

      <SelectModal
        visible={isSelectModalTestVisible}
        onClose={() => setIsSelectModalTestVisible(false)}
        title="Select modal (QA)"
        options={[
          { value: 'a', label: 'First option' },
          { value: 'b', label: 'Second option' },
          { value: 'c', label: 'Third option with a longer label' },
        ]}
        selectedValue={selectModalTestValue}
        onSelect={(val) => {
          setSelectModalTestValue(val);
          setIsSelectModalTestVisible(false);
        }}
      />

      <MoveCopyMealModal
        visible={isMoveCopyMealVisible}
        onClose={() => setIsMoveCopyMealVisible(false)}
        onConfirm={async (draft) => {
          console.log('Move/Copy confirmed:', draft);
        }}
        mode={moveCopyMode}
        sourceMealType="lunch"
        sourceDate={new Date()}
        sourceTime={new Date(2000, 0, 15, 12, 30)}
      />

      <NotificationsSettingsModal
        visible={isNotificationsSettingsVisible}
        onClose={() => setIsNotificationsSettingsVisible(false)}
      />

      <PastWorkoutBottomMenu
        visible={isPastWorkoutBottomMenuVisible}
        onClose={() => setIsPastWorkoutBottomMenuVisible(false)}
        workoutName="Sample Workout"
        onEdit={() => console.log('Edit workout')}
        onShare={() => console.log('Share workout')}
        onDelete={() => console.log('Delete workout')}
        onPreview={() => console.log('Preview workout')}
      />

      <PastWorkoutsHistoryFilterMenu
        visible={isPastWorkoutsFilterVisible}
        onClose={() => setIsPastWorkoutsFilterVisible(false)}
        onApplyFilters={(filters) => console.log('Applied filters:', filters)}
        onClearFilters={() => console.log('Cleared filters')}
      />

      <RecentNutritionHistoryModal
        visible={isRecentNutritionHistoryVisible}
        onClose={() => setIsRecentNutritionHistoryVisible(false)}
        onFoodClick={(food) => console.log('Food clicked:', food)}
        portion100gName="100g"
      />

      <ScannedFoodDetailsModal
        visible={isScannedFoodDetailsVisible}
        onClose={() => setIsScannedFoodDetailsVisible(false)}
        barcode="3017620425035"
        onAddFood={(food) => console.log('Food added from scan:', food)}
      />

      {isThemePickerVisible ? (
        <ThemePickerModal
          initial={{ preference: 'kinetic-retro', plated: null, background: null }}
          onClose={() => setIsThemePickerVisible(false)}
          onApply={() => Promise.resolve()}
        />
      ) : null}

      <VisualSettingsModal
        visible={isVisualSettingsVisible}
        onClose={() => setIsVisualSettingsVisible(false)}
      />

      <AddExerciseToSessionModal
        visible={isAddExerciseToSessionVisible}
        onClose={() => setIsAddExerciseToSessionVisible(false)}
        workoutLogId="test-workout-log-id"
      />

      <SavedForLaterModal
        visible={isSavedForLaterVisible}
        onClose={() => setIsSavedForLaterVisible(false)}
      />
    </SafeAreaView>
  );
}
