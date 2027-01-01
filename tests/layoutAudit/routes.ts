import { MODAL_BUTTON_TEXTS, RETIRED_MODAL_BUTTONS } from '@/tests/helpers/modalFixture';

export interface AuditRoute {
  name: string;
  path: string;
  file: string;
  area: 'main' | 'onboarding';
  introSheet?: {
    testId: string;
    dismiss: { file: string; keyPath: string[] };
  };
}

export interface UnauditedRoute {
  file: string;
  reason: string;
}

const YEAR = new Date().getFullYear();

export const MAIN_ROUTES: AuditRoute[] = [
  { name: 'home', path: '', file: 'index', area: 'main' },
  { name: 'food', path: '/nutrition/food', file: 'nutrition/food', area: 'main' },
  { name: 'progress', path: '/progress', file: 'progress', area: 'main' },
  { name: 'profile', path: '/profile', file: 'profile', area: 'main' },
  { name: 'settings', path: '/settings', file: 'settings', area: 'main' },
  { name: 'notes', path: '/notes', file: 'notes', area: 'main' },
  { name: 'cycle', path: '/cycle', file: 'cycle', area: 'main' },
  { name: 'comeback', path: '/comeback', file: 'comeback', area: 'main' },
  {
    name: 'weekly-review',
    path: '/weekly-review',
    file: 'weekly-review',
    area: 'main',
    introSheet: {
      testId: 'weekly-review-welcome',
      dismiss: { file: 'workoutSession', keyPath: ['weeklyReview', 'welcome', 'cta'] },
    },
  },
  {
    name: 'year-in-review',
    path: `/year-in-review?year=${YEAR}`,
    file: 'year-in-review',
    area: 'main',
  },
  { name: 'workouts', path: '/workout/workouts', file: 'workout/workouts', area: 'main' },
];

export const ONBOARDING_ROUTES: AuditRoute[] = [
  { name: 'landing', path: '/onboarding/landing', file: 'onboarding/landing' },
  { name: 'setup-method', path: '/onboarding/setup-method', file: 'onboarding/setup-method' },
  { name: 'quick-goals', path: '/onboarding/quick-goals', file: 'onboarding/quick-goals' },
  {
    name: 'quick-body-stats',
    path: '/onboarding/quick-body-stats',
    file: 'onboarding/quick-body-stats',
  },
  {
    name: 'training-setup-personalized',
    path: '/onboarding/training-setup?mode=personalized',
    file: 'onboarding/training-setup',
  },
  {
    name: 'personalized-goals',
    path: '/onboarding/personalized-goals',
    file: 'onboarding/personalized-goals',
  },
  {
    name: 'personalized-body-stats',
    path: '/onboarding/personalized-body-stats',
    file: 'onboarding/personalized-body-stats',
  },
  {
    name: 'personalized-experience',
    path: '/onboarding/personalized-experience',
    file: 'onboarding/personalized-experience',
  },
  {
    name: 'personalized-preferences',
    path: '/onboarding/personalized-preferences',
    file: 'onboarding/personalized-preferences',
  },
  {
    name: 'personalized-cycle',
    path: '/onboarding/personalized-cycle',
    file: 'onboarding/personalized-cycle',
  },
  { name: 'cycle-setup', path: '/onboarding/cycle-setup', file: 'onboarding/cycle-setup' },
  { name: 'coach-persona', path: '/onboarding/coach-persona', file: 'onboarding/coach-persona' },
  {
    name: 'nutrition-goals',
    path: '/onboarding/nutrition-goals',
    file: 'onboarding/nutrition-goals',
  },
  {
    name: 'nutrition-goals-results',
    path: '/onboarding/nutrition-goals-results',
    file: 'onboarding/nutrition-goals-results',
  },
  { name: 'first-workout', path: '/onboarding/first-workout', file: 'onboarding/first-workout' },
  { name: 'health-connect', path: '/onboarding/health-connect', file: 'onboarding/health-connect' },
  { name: 'label-reader', path: '/onboarding/label-reader', file: 'onboarding/label-reader' },
  { name: 'on-device-ai', path: '/onboarding/on-device-ai', file: 'onboarding/on-device-ai' },
  {
    name: 'on-device-ai-options',
    path: '/onboarding/on-device-ai-options',
    file: 'onboarding/on-device-ai-options',
  },
  { name: 'musclog-api', path: '/onboarding/musclog-api', file: 'onboarding/musclog-api' },
  { name: 'ai-setup', path: '/onboarding/ai-setup', file: 'onboarding/ai-setup' },
  { name: 'ai-provider', path: '/onboarding/ai-provider', file: 'onboarding/ai-provider' },
  { name: 'ai-chat', path: '/onboarding/ai-chat', file: 'onboarding/ai-chat' },
  { name: 'ai-external', path: '/onboarding/ai-external', file: 'onboarding/ai-external' },
  { name: 'ai-review', path: '/onboarding/ai-review', file: 'onboarding/ai-review' },
].map((route) => ({ ...route, area: 'onboarding' as const }));

export interface AuditFlow {
  name: string;
  files: string[];
  steps: string[];
}

export const AUDIT_FLOWS: AuditFlow[] = [
  {
    name: 'workout',
    files: ['workout/workout-session', 'workout/workout-summary'],
    steps: [
      'workout-session (guided)',
      'workout-session (inline)',
      'workout-session (set states)',
      'workout-session (rest panel)',
      'workout-session (get ready)',
      'workout-session (rest over)',
      'workout-session (set details)',
      'workout-session (why)',
      'workout-session (notes)',
      'workout-session (workout options)',
      'workout-session (end workout)',
      'workout-summary',
      'workout-summary (session feedback)',
    ],
  },
  {
    name: 'whats-new',
    files: [],
    steps: [
      'whats-new (tour intro)',
      'whats-new (tour page)',
      'whats-new (workout settings)',
      'whats-new (cardio log)',
      'whats-new (replay intro)',
      'whats-new (replay page)',
    ],
  },
  {
    name: 'weekly-review-flow',
    files: [],
    steps: [
      'weekly-review (training decided)',
      'weekly-review (weekly targets)',
      'weekly-review (log weight)',
      'weekly-review (recommendation ready)',
      'weekly-review (edit recommendation)',
      'weekly-review (applied)',
      'weekly-review (earlier review)',
      'weekly-review (legacy check-in)',
      'weekly-review (week off)',
    ],
  },
  {
    name: 'comeback-flow',
    files: [],
    steps: [
      'comeback (home offer)',
      'comeback (setup)',
      'comeback (running)',
      'comeback (home active)',
      'comeback (tailor)',
      'comeback (edit)',
      'comeback (home stalled)',
      'comeback (graduated)',
    ],
  },
  {
    name: 'diary',
    files: [],
    steps: [
      'diary (food entry)',
      'diary (grouped meal)',
      'diary (increase portion)',
      'diary (my meals)',
      'diary (meal options)',
      'diary (saved meal)',
      'diary (day summary menu)',
      'diary (selection)',
    ],
  },
  {
    name: 'cycle-flow',
    files: [],
    steps: [
      'cycle (day log)',
      'cycle (prediction details)',
      'cycle (appointment summary)',
      'cycle (log past period)',
      'cycle (periods)',
      'cycle (edit period)',
      'cycle (life stage)',
      'cycle (compare)',
      'cycle (trends)',
      'cycle (reminder explainer)',
    ],
  },
  {
    name: 'devices-flow',
    files: ['devices/index', 'devices/add', 'devices/[id]'],
    steps: [
      'devices (empty)',
      'devices (prepare)',
      'devices (found)',
      'devices (tilt)',
      'devices (added)',
      'devices (list)',
      'devices (detail)',
      'devices (detail connected)',
      'devices (technical)',
      'devices (forget)',
    ],
  },
];

export const UNAUDITED_ROUTES: UnauditedRoute[] = [
  { file: '_layout', reason: 'layout, renders no screen of its own' },
  {
    file: 'open',
    reason: 'hands a link from the public bridge page to the screen that owns it and draws nothing',
  },
  {
    file: 'nutrition/checkin-list',
    reason: 'deprecated redirect to the Weekly Review, kept for saved links',
  },
  {
    file: 'camera',
    reason: 'opens the camera for the home screen widget and draws nothing of its own',
  },
];

export const AUDIT_ONLY_MODAL_BUTTONS = [
  'Open AI Behavior Modal',
  'Open Cycle Settings Modal',
  'Open Theme Picker',
  'Date (default)',
  'Time (default)',
  'Date (compact)',
  'Time (compact)',
  'Open Meal Photo Details Modal',
  'Open Coach Meal Plan Review Modal',
  'Open Coach Workout Plan Review Modal',
  'Open Premium Modal (Loading)',
  'Open Premium Modal (Not Subscribed)',
  'Open Premium Modal (Active)',
  'Open Premium Modal (Exhausted)',
  'Open Premium Modal (Removed)',
  'Open Premium Modal (Revoked)',
  'Open Premium Modal (At Capacity)',
  'Open Premium Modal (Offline)',
  'Open Premium Modal (Waiting For Store)',
  'Open Premium Modal (Confirming Subscription)',
  'Open Premium Modal (Confirming Slowly)',
  'Open Premium Modal (Resetting)',
  'Open Supporter Modal (Loading)',
  'Open Supporter Modal (Ready)',
  'Open Supporter Modal (Long Prices)',
  'Open Supporter Modal (Thank You)',
  'Open Supporter Modal (Pending)',
  'Open Supporter Modal (Buying)',
  'Open Supporter Modal (Offline)',
  'Open Supporter Modal (Not Allowed)',
  'Open Supporter Modal (Restore Only)',
  'Open Supporter Modal (Failed)',
  'Open AI Label Context Modal',
  'Open Food Barcode Sheet',
  'Open Assistant Files Sheet',
  'Open Workout Share Sheet',
  'Open Long Confirmation',
  'Open Long Centered Modal',
  'Open Edit Template Exercise Modal',
  'Open Swap Template Exercise Modal',
  'Open Plan Review Add Modal',
  'Open Photo Choice Sheet',
  'Open Camera Mode Menu',
  'Open Calculation Sources Sheet',
  'Open Cloud Modal (Off)',
  'Open Cloud Modal (On)',
  'Open Cloud Modal (Lapsed)',
  'Open Cloud Modal (Paused)',
  'Open Cloud Modal (Phone Limit)',
  'Open Cloud Modal (Other Sign In)',
  'Open Cloud Modal (Outdated)',
  'Open Cloud Modal (No Iron)',
  'Open Premium Modal (Cloud Plan)',
  'Open Premium Modal (Both Plans)',
];

export const MODAL_AUDIT_BUTTONS: string[] = [
  ...MODAL_BUTTON_TEXTS,
  ...AUDIT_ONLY_MODAL_BUTTONS,
].filter((label) => !RETIRED_MODAL_BUTTONS.includes(label));

export type ModalCoverage = { fixture: string } | { flow: string } | { unaudited: string };

export const MODAL_COVERAGE: Record<string, ModalCoverage> = {
  'components/settings/PromptLanguageConfirmModal.tsx': {
    unaudited:
      'a ConfirmationModal with fixed copy and no layout of its own; ConfirmationModal is audited by its fixture',
  },
  'components/camera/PhotoChoiceSheet.tsx': { fixture: 'Open Photo Choice Sheet' },
  'components/health/CalculationSourcesSheet.tsx': { fixture: 'Open Calculation Sources Sheet' },
  'components/progress/DietBalanceDetailModal.tsx': {
    unaudited: 'not scripted yet: Progress → Diet balance card → View details',
  },
  'components/progress/TrainingBalanceDetailModal.tsx': {
    unaudited: 'not scripted yet: Progress → Training balance card → See breakdown',
  },
  'components/BottomPopUpMenu.tsx': { flow: 'diary (meal options)' },
  'components/DailySummaryBottomMenu.tsx': { flow: 'diary (day summary menu)' },
  'components/NavigationMenu.tsx': {
    unaudited: 'the bottom tab bar, not a modal; audited on every screen that shows it',
  },
  'components/navigation/CenterHoldMenu.tsx': {
    unaudited:
      'shown only while the center button is held; captured by tests/screenshot-voice.spec.ts',
  },
  'components/WorkoutDetailsMenu.tsx': {
    unaudited: 'not scripted yet: Workouts → a workout card’s menu',
  },
  'components/ZoomableImageModal.tsx': {
    unaudited: 'not scripted yet: a meal photo thumbnail (no seeded meal has a photo)',
  },
  'components/aiOnboarding/PasteJsonSheet.tsx': {
    unaudited: 'not scripted yet: onboarding → set up with ChatGPT or Claude → paste the answer',
  },
  'components/cards/IngredientListModal.tsx': {
    unaudited:
      'not scripted yet: food details → nutrition card → ingredients (needs a food with an ingredient list)',
  },
  'components/comeback/ComebackSetupModal.tsx': { flow: 'comeback (setup)' },
  'components/cycle/AppointmentSummarySheet.tsx': { flow: 'cycle (appointment summary)' },
  'components/cycle/CycleDaySheet.tsx': { flow: 'cycle (day log)' },
  'components/cycle/PredictionDetailsSheet.tsx': { flow: 'cycle (prediction details)' },
  'components/cycle/ReminderExplainerSheet.tsx': { flow: 'cycle (reminder explainer)' },
  'components/localModels/ImportModelSheet.tsx': {
    unaudited:
      'not scripted yet: Settings → AI providers → on-device AI → a model card → import from files (native only: the web store refuses imports)',
  },
  'components/modals/AINotConfiguredModal.tsx': { fixture: 'Open AI Not Configured Modal' },
  'components/modals/PremiumModal.tsx': { fixture: 'Open Premium Modal (Loading)' },
  'components/modals/CloudSettingsModal.tsx': { fixture: 'Open Cloud Modal (Off)' },
  'components/modals/SupporterModal.tsx': { fixture: 'Open Supporter Modal (Loading)' },
  'components/camera/MealPhotoDetailsModal.tsx': { fixture: 'Open Meal Photo Details Modal' },
  'components/modals/MealPhotoCaptureModal.tsx': {
    unaudited: 'not scripted yet: My meals → New meal → Generate meals with AI → the + photo tile',
  },
  'components/coach/CoachContextSheet.tsx': {
    unaudited: 'not scripted yet: the coach → the info icon under a reply',
  },
  'components/modals/AINutritionTrackingContextModal.tsx': {
    fixture: 'Open AI Nutrition Context Modal',
  },
  'components/modals/AILabelContextModal.tsx': { fixture: 'Open AI Label Context Modal' },
  'components/modals/AiContextSheet.tsx': { fixture: 'Open AI Label Context Modal' },
  'components/modals/AISettingsModal.tsx': { fixture: 'Open AI Settings Modal' },
  'components/modals/AIBehaviorSettingsModal.tsx': { fixture: 'Open AI Behavior Modal' },
  'components/modals/ThemePickerModal.tsx': { fixture: 'Open Theme Picker' },
  'components/modals/ThirdPartyNoticesModal.tsx': { fixture: 'Open Third Party Notices Modal' },
  'components/modals/AiProviderConsentModal.tsx': {
    unaudited:
      'a ConfirmationModal with consent copy and no layout of its own; ConfirmationModal is audited by its fixture',
  },
  'components/modals/DiscardChangesModal.tsx': {
    unaudited:
      'a ConfirmationModal with fixed copy and no layout of its own; ConfirmationModal is audited by its fixture',
  },
  'components/modals/AddExerciseModal.tsx': { fixture: 'Open Add Exercise Modal' },
  'components/modals/AddExerciseToSessionModal.tsx': {
    fixture: 'Open Add Exercise To Session Modal',
  },
  'components/modals/AddFoodItemToMealModal.tsx': { fixture: 'Open Add Food Item to Meal Modal' },
  'components/modals/AddFoodModal.tsx': { fixture: 'Open Add Food Modal' },
  'components/modals/AddMealModal.tsx': { fixture: 'Open Add Meal Modal' },
  'components/modals/AddUserMetricEntryModal.tsx': { flow: 'weekly-review (log weight)' },
  'components/modals/AiCustomPromptEditModal.tsx': { fixture: 'Open AI Custom Prompt Edit Modal' },
  'components/modals/AiCustomPromptsModal.tsx': { fixture: 'Open AI Custom Prompts Modal' },
  'components/modals/BarcodeCameraModal.tsx': { fixture: 'Open Barcode Camera Modal' },
  'components/modals/BarcodeTextSearchSheet.tsx': {
    unaudited: 'not scripted yet: the barcode camera → type a barcode instead',
  },
  'components/modals/BasicSettingsModal.tsx': { fixture: 'Open Basic Settings Modal' },
  'components/modals/BleDevicePreviewModal.tsx': {
    unaudited: 'native Bluetooth preview; web renders BleDevicePreviewModal.web instead',
  },
  'components/modals/BleDevicePreviewModal.web.tsx': {
    unaudited:
      'not scripted yet: Devices → a connected sensor → Check live data, which needs data the simulated sensor does not give the preview',
  },
  'components/modals/BleWorkoutDataModal.tsx': {
    unaudited: 'not scripted yet: Settings → Backups and data → Sensor data',
  },
  'components/modals/BodyMetricsHistoryFilterMenu.tsx': {
    unaudited: 'not scripted yet: Body metrics history → filter',
  },
  'components/modals/BodyMetricsHistoryModal.tsx': { fixture: 'Open Body Metrics History Modal' },
  'components/modals/BrowseTemplatesModal.tsx': { fixture: 'Open Browse Templates Modal' },
  'components/modals/CenteredModal.tsx': { fixture: 'Open Centered Modal' },
  'components/modals/CheckinDetailsModal.tsx': { flow: 'weekly-review (legacy check-in)' },
  'components/modals/CircadianScienceModal.tsx': {
    unaudited: 'not scripted yet: the calories burned card → how this is calculated',
  },
  'components/modals/CoachModal.tsx': { fixture: 'Open Coach Modal' },
  'components/modals/CoachQuickSettingsModal.tsx': {
    unaudited: 'not scripted yet: the coach → its settings button',
  },
  'components/modals/CombineIntoMealModal.tsx': {
    unaudited: 'not scripted yet: diary selection of two logs → Actions → Combine into meal',
  },
  'components/modals/ConfirmationModal.tsx': { fixture: 'Default Variant' },
  'components/modals/CopyDayFromHistoryModal.tsx': {
    unaudited: 'not scripted yet: diary → More options → copy a day',
  },
  'components/modals/CreateCustomFoodModal.tsx': { fixture: 'Open New Custom Food Modal' },
  'components/modals/CreateEditPlanModal.tsx': {
    unaudited: 'not scripted yet: Workouts → a plan section → edit plan',
  },
  'components/nutrition/DiaryInsightsSheet.tsx': {
    unaudited: 'not scripted yet: diary → day summary or meal menu → insights (AI)',
  },
  'components/nutrition/NamesYouUseSheet.tsx': {
    unaudited: 'not scripted yet: Food or Meal edit → Names you use',
  },
  'components/modals/EditFoodModal.tsx': {
    unaudited: 'not scripted yet: Settings → Data → Food → edit a food',
  },
  'components/modals/CreateExerciseModal.tsx': { fixture: 'Open Create Exercise Modal' },
  'components/modals/CreateFoodPortionModal.tsx': { fixture: 'Open Create Food Portion Modal' },
  'components/modals/CreateMealModal.tsx': { fixture: 'Open Create Meal Modal' },
  'components/modals/CreateWorkoutModal.tsx': { fixture: 'Open Create Workout Modal' },
  'components/modals/CreateWorkoutOptionsModal.tsx': { fixture: 'Open Create Workout Options' },
  'components/modals/CustomCoachPersonaModal.tsx': {
    unaudited: 'not scripted yet: Settings → AI → coach persona → write your own',
  },
  'components/modals/CycleContextModal.tsx': { flow: 'cycle (life stage)' },
  'components/modals/CyclePortabilityModal.tsx': {
    unaudited: 'not scripted yet: cycle settings → export or import cycle data',
  },
  'components/modals/CycleSettingsModal.tsx': { fixture: 'Open Cycle Settings Modal' },
  'components/modals/DataLogFilterSheet.tsx': {
    unaudited: 'not scripted yet: Settings → Backups and data → data list → filter',
  },
  'components/modals/DataLogModal.tsx': { fixture: 'Open Food Data Modal' },
  'components/modals/DataSettingsModal.tsx': { fixture: 'Open Data Settings Modal' },
  'components/modals/DatePickerModal.tsx': { fixture: 'Date (default)' },
  'components/modals/EditFitnessDetailsModal.tsx': { fixture: 'Open Edit Fitness Details Modal' },
  'components/modals/EditGymModal.tsx': {
    unaudited: 'not scripted yet: workout settings → add a gym',
  },
  'components/modals/EditPastWorkoutDataModal.tsx': {
    fixture: 'Open Edit Past Workout Data Modal',
  },
  'components/modals/EditPeriodModal.tsx': { flow: 'cycle (edit period)' },
  'components/modals/EditPersonalInfoModal.tsx': { fixture: 'Open Edit Personal Info Modal' },
  'components/modals/EditWorkoutMetadataModal.tsx': { fixture: 'Open Edit Workout Metadata Modal' },
  'components/modals/EndWorkoutModal.tsx': { flow: 'workout-session (end workout)' },
  'components/modals/ExerciseGoalCreationModal.tsx': {
    unaudited: 'not scripted yet: Goals → add a fitness goal',
  },
  'components/modals/ExerciseGoalDetailModal.tsx': {
    unaudited: 'not scripted yet: Goals → a fitness goal (the audit seed creates two)',
  },
  'components/modals/ExercisesModal.tsx': { fixture: 'Open Exercises Modal' },
  'components/modals/FoodMealDetailsModal.tsx': { flow: 'diary (food entry)' },
  'components/modals/FoodMealTrackingDetailsModal.tsx': { flow: 'diary (saved meal)' },
  'components/modals/FoodNotFoundModal.tsx': { fixture: 'Open Food Not Found Modal' },
  'components/modals/FoodSearchModal.tsx': { fixture: 'Open Food Search Modal' },
  'components/modals/GeneratedMealModal.tsx': {
    unaudited:
      'not scripted yet: My meals → New meal → Generate meal with AI → generate meals and review the result',
  },
  'components/freshStart/FreshStartSheet.tsx': {
    unaudited:
      'not scripted yet: Home → New year card (26 December to the first Monday of January, so the flow needs page.clock.setFixedTime inside it) → Plan my weeks',
  },
  'components/modals/DraftIngredientDetailsModal.tsx': {
    unaudited:
      'covered separately by tests/draft-ingredient-details.spec.ts: both external import details, edit and replacement flows',
  },
  'components/modals/MealRowEditorModal.tsx': {
    unaudited:
      'DraftIngredientDetailsModal with the meal review wording, covered by tests/draft-ingredient-details.spec.ts',
  },
  'components/modals/ExternalFoodLogModal.tsx': { fixture: 'Open External Food Log Modal' },
  'components/modals/FoodDayReviewModal.tsx': { fixture: 'Open Food Day Review Modal' },
  'components/modals/EditMealModal.tsx': {
    unaudited:
      'the same MealReviewBody as LogMealModal, which has its own fixture, opened by tapping a meal of FoodDayReviewModal',
  },
  'components/modals/ExternalMealPlanModal.tsx': { fixture: 'Open External Meal Plan Modal' },
  'components/modals/MealPlanReviewModal.tsx': { fixture: 'Open Coach Meal Plan Review Modal' },
  'components/modals/WorkoutPlanReviewModal.tsx': {
    fixture: 'Open Coach Workout Plan Review Modal',
  },
  'components/modals/EditTemplateExerciseModal.tsx': {
    fixture: 'Open Edit Template Exercise Modal',
  },
  'components/modals/SwapTemplateExerciseModal.tsx': {
    fixture: 'Open Swap Template Exercise Modal',
  },
  'components/planReview/PlanReviewAddModal.tsx': { fixture: 'Open Plan Review Add Modal' },
  'components/modals/MealPrepModal.tsx': { fixture: 'Open Meal Prep Modal' },
  'components/modals/PlannedMealsModal.tsx': { fixture: 'Open Planned Meals Modal' },
  'components/modals/AdjustBatchPortionSheet.tsx': { fixture: 'Open Adjust Batch Portion Sheet' },
  'components/modals/FoodBarcodeSheet.tsx': { fixture: 'Open Food Barcode Sheet' },
  'components/modals/AssistantFilesSheet.tsx': { fixture: 'Open Assistant Files Sheet' },
  'components/modals/ExternalWorkoutPlanModal.tsx': { fixture: 'Open External Workout Plan Modal' },
  'components/modals/WorkoutShareSheet.tsx': { fixture: 'Open Workout Share Sheet' },
  'components/modals/ShareLinkImportModal.tsx': { fixture: 'Open Share Link Import Modal' },
  'components/modals/FullScreenModal.tsx': { fixture: 'Open Full Screen Modal' },
  'components/modals/GenerateWorkoutWithAiModal.tsx': {
    unaudited: 'not scripted yet: Workouts → create workout → generate with AI',
  },
  'components/modals/GenericEditModal.tsx': { fixture: 'Open Generic Edit Modal' },
  'components/modals/GoalCreationMethodModal.tsx': {
    unaudited: 'not scripted yet: Goals → add a goal',
  },
  'components/modals/GoalWizardModal.tsx': {
    unaudited: 'not scripted yet: Goals → add a goal → guided',
  },
  'components/modals/GoalsManagementModal.tsx': { fixture: 'Open Goals Management Modal' },
  'components/modals/HeightPickerModal.tsx': {
    unaudited: 'not scripted yet: body stats → height (onboarding and Profile)',
  },
  'components/modals/IngredientAmountSheet.tsx': {
    unaudited:
      'not scripted yet: My Meals → a saved meal → tap an ingredient row (the fixture meal has no ingredients)',
  },
  'components/modals/ImportWorkoutsModal.tsx': { fixture: 'Open Import Workouts Modal' },
  'components/modals/LocalBackupsModal.tsx': {
    unaudited: 'not scripted yet: Settings → Backups and data → recovery points',
  },
  'components/modals/LogCardioModal.tsx': { flow: 'whats-new (cardio log)' },
  'components/modals/IncreasePortionSheet.tsx': { flow: 'diary (increase portion)' },
  'components/modals/LogMealModal.tsx': { fixture: 'Open Log Meal Modal' },
  'components/modals/ManageSupplementsModal.tsx': {
    unaudited: 'not scripted yet: Settings → Appearance and home → Manage supplements',
  },
  'components/modals/MealGroupDetailsModal.tsx': { flow: 'diary (grouped meal)' },
  'components/modals/MealInsightsModal.tsx': {
    unaudited: 'not scripted yet: diary → a grouped meal’s menu → insights (AI)',
  },
  'components/modals/MoveCopyMealModal.tsx': { fixture: 'Move Mode' },
  'components/modals/MyMealsModal.tsx': { flow: 'diary (my meals)' },
  'components/modals/NotificationsSettingsModal.tsx': {
    fixture: 'Open Notifications Settings Modal',
  },
  'components/modals/NutritionGoalsModal.tsx': { fixture: 'Open Nutrition Goals Modal' },
  'components/modals/RestoreConfirmationModal.tsx': {
    unaudited:
      'not scripted yet: Settings → Backups and data → Import, or a local backup’s Restore',
  },
  'components/modals/OpticalReceiveModal.tsx': {
    unaudited:
      'not scripted yet: Settings → Backups and data → Optical transfer → receive (needs a camera)',
  },
  'components/modals/OpticalSendModal.tsx': {
    unaudited: 'not scripted yet: Settings → Backups and data → Optical transfer → send',
  },
  'components/modals/OpticalTransferModal.tsx': {
    unaudited: 'not scripted yet: Settings → Backups and data → Optical transfer',
  },
  'components/modals/PastWorkoutBottomMenu.tsx': { fixture: 'Open Past Workout Bottom Menu' },
  'components/modals/PastWorkoutDetailModal.tsx': { fixture: 'Open Past Workout Detail Modal' },
  'components/modals/PastWorkoutsHistoryFilterMenu.tsx': {
    fixture: 'Open Past Workouts Filter Menu',
  },
  'components/modals/PastWorkoutsHistoryModal.tsx': { fixture: 'Open Past Workouts History Modal' },
  'components/modals/PeriodLogModal.tsx': { flow: 'cycle (log past period)' },
  'components/modals/PortionSizesPickerModal.tsx': { fixture: 'Open Portion Sizes Picker Modal' },
  'components/modals/RecentNutritionHistoryModal.tsx': {
    fixture: 'Open Recent Nutrition History Modal',
  },
  'components/modals/ReplaceExerciseModal.tsx': { fixture: 'Open Replace Exercise Modal' },
  'components/modals/SaveForLaterPortionModal.tsx': {
    unaudited: 'not scripted yet: diary → a log’s menu → save for later',
  },
  'components/modals/SavedForLaterModal.tsx': { fixture: 'Open Saved For Later Modal' },
  'components/modals/ScaleMealPortionModal.tsx': {
    unaudited: 'not scripted yet: diary → a grouped meal’s menu → change portion',
  },
  'components/modals/ScannedFoodDetailsModal.tsx': { fixture: 'Open Scanned Food Details Modal' },
  'components/modals/SessionFeedbackModal.tsx': { flow: 'workout-summary (session feedback)' },
  'components/modals/ShareOpticalSendModal.tsx': {
    unaudited: 'not scripted yet: My meals → a meal’s menu → send to phone',
  },
  'components/modals/SmartCameraModal.tsx': { fixture: 'Open Smart Camera Modal' },
  'components/modals/StorageUsageModal.tsx': {
    unaudited: 'not scripted yet: Settings → Backups and data → Storage (native only)',
  },
  'components/modals/TimePickerModal.tsx': { fixture: 'Open Time Picker Modal' },
  'components/modals/TrackSavedForLaterFoodMealModal.tsx': {
    unaudited: 'not scripted yet: Saved for later → a saved group (none seeded)',
  },
  'components/modals/UserMenuModal.tsx': { fixture: 'Open User Menu Modal' },
  'components/modals/ViewExerciseModal.tsx': { fixture: 'Open View Exercise Modal' },
  'components/modals/VisualSettingsModal.tsx': { fixture: 'Open Visual Settings Modal' },
  'components/modals/VoiceCommandModal.tsx': {
    unaudited: 'not scripted yet: Debug → Voice command (typed), which needs a configured AI',
  },
  'components/modals/VoiceConfirmSheet.tsx': {
    unaudited:
      'not scripted yet: the shell of every voice confirmation, which needs a configured AI',
  },
  'components/modals/VoiceNumberSheet.tsx': {
    unaudited: 'not scripted yet: a voice weigh-in or body fat entry, which needs a configured AI',
  },
  'components/modals/VoiceWeightSheet.tsx': {
    unaudited: 'not scripted yet: a voice weigh-in, which needs a configured AI',
  },
  'components/modals/VoiceBodyFatSheet.tsx': {
    unaudited: 'not scripted yet: a voice body fat entry, which needs a configured AI',
  },
  'components/modals/VoiceMeasurementSheet.tsx': {
    unaudited: 'not scripted yet: a voice measurement, which needs a configured AI',
  },
  'components/modals/VoiceTranscriptModal.tsx': {
    unaudited: 'not scripted yet: holding the mic needs on-device speech recognition (not on web)',
  },
  'components/modals/WorkoutImportModal.tsx': {
    unaudited: 'not scripted yet: Settings → Backups and data → import a workout file',
  },
  'components/modals/WorkoutMusclesModal.tsx': {
    unaudited: 'not scripted yet: a past workout → muscles worked',
  },
  'components/modals/WorkoutOptionsModal.tsx': { flow: 'workout-session (workout options)' },
  'components/modals/WorkoutPlanPickerModal.tsx': {
    unaudited: 'not scripted yet: Workouts → a workout’s menu → add to plan',
  },
  'components/modals/TextReaderSettingsModal.tsx': {
    unaudited: 'iPhone only: the web build reads labels by itself and shows no row for it',
  },
  'components/modals/NutritionSettingsModal.tsx': { fixture: 'Open App Preferences Modal' },
  'components/modals/HealthSettingsModal.tsx': { fixture: 'Open Health Settings Modal' },
  'components/modals/PrivacySettingsModal.tsx': {
    unaudited: 'the web build shows only the crash report switch (App lock needs a phone)',
  },
  'components/modals/VoiceSettingsModal.tsx': {
    unaudited: 'not scripted yet: Settings → Voice (the web build has no engine or models)',
  },
  'components/modals/WorkoutSessionHistoryModal.tsx': { fixture: 'Open Workout History Modal' },
  'components/modals/WorkoutSessionOverviewModal.tsx': { fixture: 'Open Session Overview' },
  'components/modals/WorkoutSettingsModal.tsx': { flow: 'whats-new (workout settings)' },
  'components/modals/useBarcodeCameraModal.tsx': {
    unaudited: 'a hook that renders BarcodeCameraModal, which the fixture opens',
  },
  'components/settings/VoiceToolsSheet.tsx': {
    unaudited: 'not scripted yet: Settings → Voice → Voice tools, which needs a configured AI',
  },
  'components/theme/Modal.tsx': {
    unaudited: 'the primitive every modal renders through; audited through each of them',
  },
  'components/theme/Modal.web.tsx': {
    unaudited: 'the primitive every modal renders through on web; audited through each of them',
  },
  'components/weeklyReview/TargetsEditorSheet.tsx': { flow: 'weekly-review (edit recommendation)' },
  'components/whatsNew/WhatsNewModal.tsx': { flow: 'whats-new (tour intro)' },
  'components/workout/ExerciseNotesSheet.tsx': { flow: 'workout-session (notes)' },
  'components/workout/PlateCalculatorSheet.tsx': {
    unaudited: 'not scripted yet: a barbell lift’s “Why?” → plates, which needs an active gym',
  },
  'components/workout/WorkoutReminderExplainerSheet.tsx': {
    unaudited: 'opened only by tapping a workout reminder notification, which web never delivers',
  },
  'components/workout/session/ProgressionWhySheet.tsx': { flow: 'workout-session (why)' },
  'components/workout/session/SetDetailsSheet.tsx': { flow: 'workout-session (set details)' },
  'components/workout/session/VoiceLogSetSheet.tsx': {
    unaudited:
      'not scripted yet: it opens only from a spoken command with a trained workout voice head',
  },
  'components/yearInReview/YearShareSheet.tsx': {
    unaudited: 'not scripted yet: Your year in Musclog → share (captured by screenshots:wrapped)',
  },
};
