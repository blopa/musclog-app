export type GuideMarker = { id: string; left: number; top: number; labelKey: string };

export type GuidePicture = {
  file: string;
  titleKey: string;
  altKey: string;
  markers: readonly GuideMarker[];
};

export type GuideTask = {
  id: string;
  titleKey: string;
  path: readonly string[];
  descriptionKey: string;
};

export type GuideTaskGroup = { id: string; titleKey: string; tasks: readonly GuideTask[] };

const ACCOUNT = 'websiteGuide.way.places.account';
const SUMMARY_MENU = 'websiteGuide.way.places.summaryMenu';
const WORKOUTS_MENU = 'websiteGuide.way.places.workoutsMenu';
const SETTINGS = 'settings.title';

export const GUIDE_PICTURES: readonly GuidePicture[] = [
  {
    file: 'home',
    titleKey: 'websiteGuide.way.pictures.home.title',
    altKey: 'websiteGuide.way.pictures.home.alt',
    markers: [
      { id: 'account', left: 18.5, top: 2.6, labelKey: 'websiteGuide.way.pictures.home.account' },
      { id: 'summary', left: 76, top: 17.7, labelKey: 'websiteGuide.way.pictures.home.summary' },
      { id: 'actions', left: 50, top: 44.8, labelKey: 'websiteGuide.way.pictures.home.actions' },
      { id: 'center', left: 49, top: 88.6, labelKey: 'websiteGuide.way.pictures.home.center' },
      { id: 'bar', left: 70, top: 90.2, labelKey: 'websiteGuide.way.pictures.home.bar' },
    ],
  },
  {
    file: 'food',
    titleKey: 'websiteGuide.way.pictures.food.title',
    altKey: 'websiteGuide.way.pictures.food.alt',
    markers: [
      { id: 'day', left: 33, top: 3.8, labelKey: 'websiteGuide.way.pictures.food.day' },
      { id: 'mealMenu', left: 90.5, top: 9.4, labelKey: 'websiteGuide.way.pictures.food.mealMenu' },
      { id: 'entry', left: 78.5, top: 20, labelKey: 'websiteGuide.way.pictures.food.entry' },
      { id: 'add', left: 12, top: 46.2, labelKey: 'websiteGuide.way.pictures.food.add' },
    ],
  },
];

export const GUIDE_TASK_GROUPS: readonly GuideTaskGroup[] = [
  {
    id: 'food',
    titleKey: 'home.navigation.food',
    tasks: [
      {
        id: 'logFood',
        titleKey: 'websiteGuide.way.tasks.logFood.title',
        path: ['home.navigation.food', 'websiteGuide.way.places.addFood'],
        descriptionKey: 'websiteGuide.way.tasks.logFood.answer',
      },
      {
        id: 'voice',
        titleKey: 'websiteGuide.way.tasks.voice.title',
        path: ['websiteGuide.way.places.centerButton'],
        descriptionKey: 'websiteGuide.way.tasks.voice.answer',
      },
      {
        id: 'calorieGoal',
        titleKey: 'websiteGuide.way.tasks.calorieGoal.title',
        path: ['home.navigation.food', SUMMARY_MENU, 'goalsManagement.manageGoalData.editGoal'],
        descriptionKey: 'websiteGuide.way.tasks.calorieGoal.answer',
      },
      {
        id: 'repeatDay',
        titleKey: 'websiteGuide.way.tasks.repeatDay.title',
        path: ['home.navigation.food', SUMMARY_MENU, 'food.actions.copyDayFromHistory'],
        descriptionKey: 'websiteGuide.way.tasks.repeatDay.answer',
      },
      {
        id: 'saveMeal',
        titleKey: 'websiteGuide.way.tasks.saveMeal.title',
        path: ['home.navigation.food', 'food.actions.moreFoodOptions', 'meals.title'],
        descriptionKey: 'websiteGuide.way.tasks.saveMeal.answer',
      },
      {
        id: 'severalFoods',
        titleKey: 'websiteGuide.way.tasks.severalFoods.title',
        path: ['home.navigation.food', 'websiteGuide.way.places.holdEntry'],
        descriptionKey: 'websiteGuide.way.tasks.severalFoods.answer',
      },
    ],
  },
  {
    id: 'workouts',
    titleKey: 'home.navigation.workouts',
    tasks: [
      {
        id: 'startNow',
        titleKey: 'websiteGuide.way.tasks.startNow.title',
        path: ['home.navigation.workouts', 'freeTraining.startFreeTraining'],
        descriptionKey: 'websiteGuide.way.tasks.startNow.answer',
      },
      {
        id: 'createWorkout',
        titleKey: 'websiteGuide.way.tasks.createWorkout.title',
        path: ['home.navigation.workouts', WORKOUTS_MENU, 'workouts.createTemplate.title'],
        descriptionKey: 'websiteGuide.way.tasks.createWorkout.answer',
      },
      {
        id: 'weeklyPlan',
        titleKey: 'websiteGuide.way.tasks.weeklyPlan.title',
        path: ['home.navigation.workouts', WORKOUTS_MENU, 'workouts.plans.createTitle'],
        descriptionKey: 'websiteGuide.way.tasks.weeklyPlan.answer',
      },
      {
        id: 'walkOrRun',
        titleKey: 'websiteGuide.way.tasks.walkOrRun.title',
        path: ['home.navigation.workouts', WORKOUTS_MENU, 'cardio.menuItem'],
        descriptionKey: 'websiteGuide.way.tasks.walkOrRun.answer',
      },
      {
        id: 'pastWorkouts',
        titleKey: 'websiteGuide.way.tasks.pastWorkouts.title',
        path: ['home.navigation.workouts', WORKOUTS_MENU, 'workouts.history.title'],
        descriptionKey: 'websiteGuide.way.tasks.pastWorkouts.answer',
      },
      {
        id: 'strengthGoal',
        titleKey: 'websiteGuide.way.tasks.strengthGoal.title',
        path: ['home.navigation.workouts', WORKOUTS_MENU, 'exerciseGoals.title'],
        descriptionKey: 'websiteGuide.way.tasks.strengthGoal.answer',
      },
      {
        id: 'plates',
        titleKey: 'websiteGuide.way.tasks.plates.title',
        path: [SETTINGS, 'settings.workoutSettings.title', 'workoutSettings.gyms.title'],
        descriptionKey: 'websiteGuide.way.tasks.plates.answer',
      },
      {
        id: 'importWorkouts',
        titleKey: 'websiteGuide.way.tasks.importWorkouts.title',
        path: [SETTINGS, 'settings.advancedSettings.title', 'workoutImport.entry.title'],
        descriptionKey: 'websiteGuide.way.tasks.importWorkouts.answer',
      },
    ],
  },
  {
    id: 'body',
    titleKey: 'websiteGuide.way.groups.body',
    tasks: [
      {
        id: 'logWeight',
        titleKey: 'websiteGuide.way.tasks.logWeight.title',
        path: [ACCOUNT, 'userMenu.profile', 'profile.logWeight'],
        descriptionKey: 'websiteGuide.way.tasks.logWeight.answer',
      },
      {
        id: 'measurements',
        titleKey: 'websiteGuide.way.tasks.measurements.title',
        path: [ACCOUNT, 'userMenu.profile', 'profile.currentStats', 'profile.history'],
        descriptionKey: 'websiteGuide.way.tasks.measurements.answer',
      },
      {
        id: 'charts',
        titleKey: 'websiteGuide.way.tasks.charts.title',
        path: [ACCOUNT, 'userMenu.progress'],
        descriptionKey: 'websiteGuide.way.tasks.charts.answer',
      },
      {
        id: 'weeklyReview',
        titleKey: 'websiteGuide.way.tasks.weeklyReview.title',
        path: [ACCOUNT, 'userMenu.checkin'],
        descriptionKey: 'websiteGuide.way.tasks.weeklyReview.answer',
      },
      {
        id: 'cycle',
        titleKey: 'websiteGuide.way.tasks.cycle.title',
        path: [ACCOUNT, 'userMenu.cycle'],
        descriptionKey: 'websiteGuide.way.tasks.cycle.answer',
      },
      {
        id: 'myDetails',
        titleKey: 'websiteGuide.way.tasks.myDetails.title',
        path: [ACCOUNT, 'userMenu.profile', 'profile.managementItems.editFitness'],
        descriptionKey: 'websiteGuide.way.tasks.myDetails.answer',
      },
    ],
  },
  {
    id: 'app',
    titleKey: 'websiteGuide.way.groups.app',
    tasks: [
      {
        id: 'barScreens',
        titleKey: 'websiteGuide.way.tasks.barScreens.title',
        path: [SETTINGS, 'settings.visualSettings.title', 'settings.visualSettings.sectionTitle'],
        descriptionKey: 'websiteGuide.way.tasks.barScreens.answer',
      },
      {
        id: 'theme',
        titleKey: 'websiteGuide.way.tasks.theme.title',
        path: [SETTINGS, 'settings.visualSettings.title', 'settings.theme.sectionTitle'],
        descriptionKey: 'websiteGuide.way.tasks.theme.answer',
      },
      {
        id: 'widget',
        titleKey: 'websiteGuide.way.tasks.widget.title',
        path: [
          'websiteGuide.way.places.holdHomeScreen',
          'websiteGuide.way.places.widgets',
          'Musclog',
        ],
        descriptionKey: 'websiteGuide.way.tasks.widget.answer',
      },
      {
        id: 'turnOnAi',
        titleKey: 'websiteGuide.way.tasks.turnOnAi.title',
        path: [SETTINGS, 'settings.aiSettings.title'],
        descriptionKey: 'websiteGuide.way.tasks.turnOnAi.answer',
      },
      {
        id: 'notes',
        titleKey: 'websiteGuide.way.tasks.notes.title',
        path: [ACCOUNT, 'userMenu.notes'],
        descriptionKey: 'websiteGuide.way.tasks.notes.answer',
      },
      {
        id: 'backup',
        titleKey: 'websiteGuide.way.tasks.backup.title',
        path: [
          SETTINGS,
          'settings.advancedSettings.title',
          'settings.advancedSettings.exportFitnessData',
        ],
        descriptionKey: 'websiteGuide.way.tasks.backup.answer',
      },
      {
        id: 'newPhone',
        titleKey: 'websiteGuide.way.tasks.newPhone.title',
        path: [
          SETTINGS,
          'settings.advancedSettings.title',
          'settings.advancedSettings.opticalTransfer',
        ],
        descriptionKey: 'websiteGuide.way.tasks.newPhone.answer',
      },
      {
        id: 'share',
        titleKey: 'websiteGuide.way.tasks.share.title',
        path: [
          'home.navigation.workouts',
          'websiteGuide.way.places.workoutMenu',
          'workoutDetails.share',
        ],
        descriptionKey: 'websiteGuide.way.tasks.share.answer',
      },
    ],
  },
];

export const FIND_YOUR_WAY = {
  slug: 'find-your-way',
  routeKey: 'guideFindYourWay',
  titleKey: 'websiteGuide.way.title',
  introKey: 'websiteGuide.way.intro',
} as const;

export const POPULAR_TASKS: readonly string[] = [
  'logFood',
  'calorieGoal',
  'weeklyPlan',
  'pastWorkouts',
  'logWeight',
  'barScreens',
  'backup',
  'newPhone',
];
