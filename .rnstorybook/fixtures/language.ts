import { de as localeDe } from 'date-fns/locale/de';
import { enUS as localeEnUS } from 'date-fns/locale/en-US';
import { es as localeEs } from 'date-fns/locale/es';
import { fr as localeFr } from 'date-fns/locale/fr';
import { it as localeIt } from 'date-fns/locale/it';
import { nl as localeNl } from 'date-fns/locale/nl';
import { pl as localePl } from 'date-fns/locale/pl';
import { ptBR as localePtBR } from 'date-fns/locale/pt-BR';
import { ru as localeRu } from 'date-fns/locale/ru';
import { tr as localeTr } from 'date-fns/locale/tr';
import { createInstance } from 'i18next';

import addMeal from '@/lang/locales/en-us/addMeal.json';
import ai from '@/lang/locales/en-us/ai.json';
import aiOnboarding from '@/lang/locales/en-us/aiOnboarding.json';
import bleWorkoutData from '@/lang/locales/en-us/bleWorkoutData.json';
import bodyMetrics from '@/lang/locales/en-us/bodyMetrics.json';
import camera from '@/lang/locales/en-us/camera.json';
import cardio from '@/lang/locales/en-us/cardio.json';
import coach from '@/lang/locales/en-us/coach.json';
import comeback from '@/lang/locales/en-us/comeback.json';
import common from '@/lang/locales/en-us/common.json';
import createWorkout from '@/lang/locales/en-us/createWorkout.json';
import currentGoalsCard from '@/lang/locales/en-us/currentGoalsCard.json';
import cycle from '@/lang/locales/en-us/cycle.json';
import dailySummaryCard from '@/lang/locales/en-us/dailySummaryCard.json';
import datePicker from '@/lang/locales/en-us/datePicker.json';
import devices from '@/lang/locales/en-us/devices.json';
import eatingPhaseBadge from '@/lang/locales/en-us/eatingPhaseBadge.json';
import editFitnessDetails from '@/lang/locales/en-us/editFitnessDetails.json';
import editPersonalInfo from '@/lang/locales/en-us/editPersonalInfo.json';
import editScreenInfo from '@/lang/locales/en-us/editScreenInfo.json';
import editSetDetails from '@/lang/locales/en-us/editSetDetails.json';
import emptyStates from '@/lang/locales/en-us/emptyStates.json';
import endWorkout from '@/lang/locales/en-us/endWorkout.json';
import errors from '@/lang/locales/en-us/errors.json';
import exerciseGoals from '@/lang/locales/en-us/exerciseGoals.json';
import exercises from '@/lang/locales/en-us/exercises.json';
import focus from '@/lang/locales/en-us/focus.json';
import food from '@/lang/locales/en-us/food.json';
import foodSearch from '@/lang/locales/en-us/foodSearch.json';
import freeTraining from '@/lang/locales/en-us/freeTraining.json';
import freshStart from '@/lang/locales/en-us/freshStart.json';
import goalHistoryCard from '@/lang/locales/en-us/goalHistoryCard.json';
import goalsManagement from '@/lang/locales/en-us/goalsManagement.json';
import healthConnect from '@/lang/locales/en-us/healthConnect.json';
import heightPicker from '@/lang/locales/en-us/heightPicker.json';
import home from '@/lang/locales/en-us/home.json';
import imageViewer from '@/lang/locales/en-us/imageViewer.json';
import lock from '@/lang/locales/en-us/lock.json';
import logSetPerformance from '@/lang/locales/en-us/logSetPerformance.json';
import meals from '@/lang/locales/en-us/meals.json';
import muscleLoad from '@/lang/locales/en-us/muscleLoad.json';
import notes from '@/lang/locales/en-us/notes.json';
import notifications from '@/lang/locales/en-us/notifications.json';
import nutrition from '@/lang/locales/en-us/nutrition.json';
import nutritionGoals from '@/lang/locales/en-us/nutritionGoals.json';
import onboarding from '@/lang/locales/en-us/onboarding.json';
import onDeviceAi from '@/lang/locales/en-us/onDeviceAi.json';
import opticalTransfer from '@/lang/locales/en-us/opticalTransfer.json';
import optionsSelector from '@/lang/locales/en-us/optionsSelector.json';
import pastWorkoutHistory from '@/lang/locales/en-us/pastWorkoutHistory.json';
import portionSizes from '@/lang/locales/en-us/portionSizes.json';
import premium from '@/lang/locales/en-us/premium.json';
import profile from '@/lang/locales/en-us/profile.json';
import progress from '@/lang/locales/en-us/progress.json';
import replaceExercise from '@/lang/locales/en-us/replaceExercise.json';
import sessionFeedback from '@/lang/locales/en-us/sessionFeedback.json';
import settings from '@/lang/locales/en-us/settings.json';
import snackbar from '@/lang/locales/en-us/snackbar.json';
import speechRecognition from '@/lang/locales/en-us/speechRecognition.json';
import spiderChart from '@/lang/locales/en-us/spiderChart.json';
import startWorkout from '@/lang/locales/en-us/startWorkout.json';
import strengthLevels from '@/lang/locales/en-us/strengthLevels.json';
import supporter from '@/lang/locales/en-us/supporter.json';
import timePicker from '@/lang/locales/en-us/timePicker.json';
import userMenu from '@/lang/locales/en-us/userMenu.json';
import voiceInput from '@/lang/locales/en-us/voiceInput.json';
import weeklyStreakCard from '@/lang/locales/en-us/weeklyStreakCard.json';
import whatsNew from '@/lang/locales/en-us/whatsNew.json';
import widgets from '@/lang/locales/en-us/widgets.json';
import workout from '@/lang/locales/en-us/workout.json';
import workout_log_sets from '@/lang/locales/en-us/workout_log_sets.json';
import workout_logs from '@/lang/locales/en-us/workout_logs.json';
import workout_template_sets from '@/lang/locales/en-us/workout_template_sets.json';
import workoutDetail from '@/lang/locales/en-us/workoutDetail.json';
import workoutDetails from '@/lang/locales/en-us/workoutDetails.json';
import workoutHistory from '@/lang/locales/en-us/workoutHistory.json';
import workoutImport from '@/lang/locales/en-us/workoutImport.json';
import workoutLog from '@/lang/locales/en-us/workoutLog.json';
import workoutOptions from '@/lang/locales/en-us/workoutOptions.json';
import workoutReminder from '@/lang/locales/en-us/workoutReminder.json';
import workouts from '@/lang/locales/en-us/workouts.json';
import workoutSession from '@/lang/locales/en-us/workoutSession.json';
import workoutSettings from '@/lang/locales/en-us/workoutSettings.json';
import workoutSummary from '@/lang/locales/en-us/workoutSummary.json';
import workTimer from '@/lang/locales/en-us/workTimer.json';
import yearInReview from '@/lang/locales/en-us/yearInReview.json';
export const DE_DE = 'de-DE';
export const EN_US = 'en-US';
export const ES_ES = 'es-ES';
export const FR_FR = 'fr-FR';
export const IT_IT = 'it-IT';
export const NL_NL = 'nl-NL';
export const PL_PL = 'pl-PL';
export const PT_BR = 'pt-BR';
export const RU_RU = 'ru-RU';
export const TR_TR = 'tr-TR';
export const DEFAULT_LANG = EN_US;

const i18n = createInstance();
void i18n.init({
  lng: 'en-US',
  fallbackLng: 'en-US',
  resources: {
    'en-US': {
      translation: {
        ...addMeal,
        ...ai,
        ...aiOnboarding,
        ...bleWorkoutData,
        ...bodyMetrics,
        ...camera,
        ...cardio,
        ...coach,
        ...comeback,
        ...common,
        ...createWorkout,
        ...currentGoalsCard,
        ...cycle,
        ...dailySummaryCard,
        ...datePicker,
        ...devices,
        ...eatingPhaseBadge,
        ...editFitnessDetails,
        ...editPersonalInfo,
        ...editScreenInfo,
        ...editSetDetails,
        ...emptyStates,
        ...endWorkout,
        ...errors,
        ...exerciseGoals,
        ...exercises,
        ...focus,
        ...food,
        ...foodSearch,
        ...freeTraining,
        ...freshStart,
        ...goalHistoryCard,
        ...goalsManagement,
        ...healthConnect,
        ...heightPicker,
        ...home,
        ...imageViewer,
        ...lock,
        ...logSetPerformance,
        ...meals,
        ...muscleLoad,
        ...notes,
        ...notifications,
        ...nutrition,
        ...nutritionGoals,
        ...onDeviceAi,
        ...onboarding,
        ...opticalTransfer,
        ...optionsSelector,
        ...pastWorkoutHistory,
        ...portionSizes,
        ...premium,
        ...profile,
        ...progress,
        ...replaceExercise,
        ...sessionFeedback,
        ...settings,
        ...snackbar,
        ...speechRecognition,
        ...spiderChart,
        ...startWorkout,
        ...strengthLevels,
        ...supporter,
        ...timePicker,
        ...userMenu,
        ...voiceInput,
        ...weeklyStreakCard,
        ...whatsNew,
        ...widgets,
        ...workTimer,
        ...workout,
        ...workoutDetail,
        ...workoutDetails,
        ...workoutHistory,
        ...workoutImport,
        ...workoutLog,
        ...workoutOptions,
        ...workoutReminder,
        ...workoutSession,
        ...workoutSettings,
        ...workoutSummary,
        ...workout_log_sets,
        ...workout_logs,
        ...workout_template_sets,
        ...workouts,
        ...yearInReview,
      },
    },
  },
  interpolation: { escapeValue: false },
  initAsync: false,
});

export const LOCALE_MAP = {
  [DE_DE]: localeDe,
  [EN_US]: localeEnUS,
  [ES_ES]: localeEs,
  [FR_FR]: localeFr,
  [IT_IT]: localeIt,
  [NL_NL]: localeNl,
  [PL_PL]: localePl,
  [PT_BR]: localePtBR,
  [RU_RU]: localeRu,
  [TR_TR]: localeTr,
};

export const LANGUAGE_MULTIPLIERS: Record<string, number> = {
  'de-DE': 1.3,
  'es-ES': 1.25,
  'fr-FR': 1.28,
  'it-IT': 1.18,
  'nl-NL': 1.22,
  'pl-PL': 1.2,
  'pt-BR': 1.2,
  'ru-RU': 0.95,
  'tr-TR': 1.2,
};

export type LanguageKeys = keyof typeof LOCALE_MAP;
export const AVAILABLE_LANGUAGES = Object.keys(LOCALE_MAP) as LanguageKeys[];
export const languageLabels: Record<string, string> = {
  'de-DE': 'Deutsch',
  'en-US': 'English',
  'es-ES': 'Español',
  'fr-FR': 'Français',
  'it-IT': 'Italiano',
  'nl-NL': 'Nederlands',
  'pl-PL': 'Polski',
  'pt-BR': 'Português',
  'ru-RU': 'Русский',
  'tr-TR': 'Türkçe',
};
export const LANDING_LANGUAGE_STORAGE_KEY = 'musclog-storybook-lang';
// Catalogue rows are synthetic; use local English text only when code asks for fixture lookup.
export const EXERCISES_JSON = { 'en-US': [] };
export const WORKOUT_TEMPLATE_COPIES_BY_LOCALE = { 'en-US': {} };
export const FOUNDATION_FOOD_COPIES_BY_LOCALE = {};
export default i18n;
