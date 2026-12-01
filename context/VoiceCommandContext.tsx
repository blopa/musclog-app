import { useRouter } from 'expo-router';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import { useCameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { useMealTextEstimate } from '@/components/camera/useMealTextEstimate';
import { useHasCamera } from '@/components/CameraView';
import { useCoach } from '@/components/CoachContext';
import type { LogMealData } from '@/components/modals/LogMealModal';
import {
  VoiceCommandModal,
  type VoiceCommandModalState,
} from '@/components/modals/VoiceCommandModal';
import { HOME_ROUTE, NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import { useAppLock } from '@/context/AppLockContext';
import { useSmartCamera } from '@/context/SmartCameraContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useMenstrualCycle } from '@/hooks/useMenstrualCycle';
import { isNavItemAvailable } from '@/hooks/useNavigationItems';
import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { useSettings } from '@/hooks/useSettings';
import { useWrongTaskNotice } from '@/hooks/useVoiceActions';
import { useVoiceRequest } from '@/hooks/useVoiceRequest';
import { logTrackedMeal } from '@/services/trackedMealLogging';
import { interpretVoiceCommand } from '@/services/voiceCommand';
import { findSpokenWorkout } from '@/services/voiceWorkout';
import { AiCancelledError, describeAiError } from '@/utils/aiErrors';
import { aiReadiness } from '@/utils/aiReadiness';
import { combineLocalDateAndTime, formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { AiCreditsError } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';
import { singleFoodOf } from '@/utils/trackedMealTotals';
import type { VoiceAction, VoiceActionTool, VoiceScreen } from '@/utils/voiceCommand/types';
import { setPendingVoiceAction } from '@/utils/voiceCommand/voiceActionInbox';
import type { WorkoutChoice } from '@/utils/voiceCommand/workoutMatch';

type VoiceCommandContextType = {
  ready: boolean;
  submit: (transcript: string) => void;
};

const VoiceCommandContext = createContext<VoiceCommandContextType>({
  ready: false,
  submit: () => {},
});

const ERROR_SNACKBAR_MS = 4000;
const FAILED_MESSAGE = { messageKey: 'voiceInput.command.failed' };

export function VoiceCommandProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { openCoach } = useCoach();
  const { isAiConfigured, aiProvider, isAiMealPhotoEnabled } = useSettings();
  const { openCamera } = useSmartCamera();
  const hasCamera = useHasCamera();
  const { isLocked } = useAppLock();
  const workoutLocked = isLocked('workout');
  const onDeviceStatus = useOnDeviceStatus();
  const { isActive: isCycleActive } = useMenstrualCycle();
  const showWrongTaskNotice = useWrongTaskNotice();
  const ai = useCameraAiProcessing();
  const estimateMeal = useMealTextEstimate(ai);
  const ready =
    aiReadiness({ isAiConfigured, aiProvider, onDeviceState: onDeviceStatus.state }) === 'ready';
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const [state, setState] = useState<VoiceCommandModalState | null>(null);
  useKeepScreenAwake(
    'voice-command-processing',
    state?.kind === 'working' || state?.kind === 'estimating'
  );

  const mealSavedRef = useRef(false);
  const cardioSavedRef = useRef(false);
  const { abandon, capture, start } = useVoiceRequest(ai.abandon);

  const close = useCallback(() => {
    abandon();
    setState(null);
  }, [abandon]);

  useEffect(() => {
    if (workoutLocked && state?.kind === 'workoutChoice') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState(null);
      router.navigate(NAV_DESTINATIONS.workouts.route);
    }
  }, [router, state?.kind, workoutLocked]);

  const showError = useCallback(
    (message: string) => showSnackbar('error', message, { duration: ERROR_SNACKBAR_MS }),
    [showSnackbar]
  );

  const openScreen = useCallback(
    (screen: VoiceScreen) => {
      if (screen === 'home') {
        router.navigate(HOME_ROUTE);

        return;
      }

      const { route } = NAV_DESTINATIONS[screen];
      if (route === null) {
        openCoach();
      } else {
        router.navigate(route);
      }
    },
    [openCoach, router]
  );

  const openWorkoutPreview = useCallback(
    ({ templateId, planId }: Pick<WorkoutChoice, 'templateId' | 'planId'>) => {
      setState(null);
      setPendingVoiceAction({ kind: 'previewWorkout', templateId, planId });
      router.navigate(NAV_DESTINATIONS.workouts.route);
    },
    [router]
  );

  const startWorkout = useCallback(
    async (transcript: string, said: string) => {
      const isCurrent = capture();
      setState({ kind: 'working', transcript });
      try {
        const lookup = await findSpokenWorkout(said);
        if (!isCurrent()) {
          return;
        }

        if (lookup.kind === 'found') {
          openWorkoutPreview(lookup.workout);

          return;
        }

        if (lookup.kind === 'choose') {
          setState({ kind: 'workoutChoice', transcript, workouts: lookup.workouts });

          return;
        }

        setState(null);
        if (lookup.kind === 'active') {
          router.navigate(`/app/workout/workout-session?workoutLogId=${lookup.workoutLogId}`);
          showSnackbar('success', t('voiceInput.command.workoutActive'));

          return;
        }

        router.navigate(NAV_DESTINATIONS.workouts.route);
      } catch (error) {
        if (!isCurrent()) {
          return;
        }

        setState(null);
        handleError(error, 'voiceCommand.findWorkout', { showSnackbar: false });
        showError(t(FAILED_MESSAGE.messageKey));
      }
    },
    [capture, openWorkoutPreview, router, showError, showSnackbar, t]
  );

  const startMealEstimate = useCallback(
    (transcript: string, action: Extract<VoiceAction, { kind: 'logMeal' }>) => {
      const isCurrent = capture();
      setState({ kind: 'estimating', transcript });
      void estimateMeal({
        transcript: action.description,
        onEstimate: (review) => {
          if (isCurrent()) {
            mealSavedRef.current = false;
            setState({
              kind: 'mealReview',
              transcript,
              review,
              day: action.day,
              mealType: action.mealType,
            });
          }
        },
        onError: (message) => {
          if (isCurrent()) {
            showError(message);
          }
        },
        onFailure: () => {
          if (isCurrent()) {
            setState(null);
          }
        },
      });
    },
    [capture, estimateMeal, showError]
  );

  const perform = useCallback(
    (transcript: string, action: VoiceAction, offered: VoiceActionTool[]) => {
      switch (action.kind) {
        case 'copyMeal':
        case 'searchFood':
          setState(null);
          setPendingVoiceAction(action);
          router.navigate(NAV_DESTINATIONS.food.route);

          return;
        case 'addNote':
          setState(null);
          setPendingVoiceAction(action);
          router.navigate(NAV_DESTINATIONS.notes.route);

          return;
        case 'goTo':
          if (action.screen !== 'home' && !isNavItemAvailable(action.screen, isCycleActive)) {
            setState({ kind: 'pick', transcript, offered });

            return;
          }

          setState(null);
          openScreen(action.screen);
          showWrongTaskNotice();

          return;
        case 'logBodyFat':
          setState({ kind: 'bodyFat', transcript, bodyFat: action });

          return;
        case 'logWeight':
          setState({ kind: 'weight', transcript, weighIn: action });

          return;
        case 'logMeasurement':
          setState({ kind: 'measurement', transcript, measurement: action });

          return;
        case 'logMeal':
          startMealEstimate(transcript, action);

          return;
        case 'askCoach':
          setState(null);
          openCoach({ composerText: action.text });

          return;
        case 'openCamera': {
          setState(null);
          const mode = action.mode === 'barcode-scan' || isAiMealPhotoEnabled ? action.mode : null;
          openCamera({ ...(mode ? { mode } : {}), showBarcodeTextSearch: true });

          return;
        }

        case 'startWorkout':
          void startWorkout(transcript, action.said);

          return;
        case 'previewWorkout':
          openWorkoutPreview(action);

          return;
        case 'logCardio':
          cardioSavedRef.current = false;
          setState({
            kind: 'cardio',
            transcript,
            initial: {
              activity: action.activity,
              distanceM: action.distanceM,
              durationS: action.durationS,
              endedAt: combineLocalDateAndTime(action.day, new Date()),
            },
          });

          return;
      }
    },
    [
      isAiMealPhotoEnabled,
      isCycleActive,
      openCamera,
      openCoach,
      openScreen,
      openWorkoutPreview,
      router,
      showWrongTaskNotice,
      startMealEstimate,
      startWorkout,
    ]
  );

  const submit = useCallback(
    (transcript: string, tool?: VoiceActionTool) => {
      const { signal, isCurrent } = start();
      setPendingVoiceAction(null);
      setState({ kind: 'working', transcript });

      const run = async () => {
        try {
          const outcome = await interpretVoiceCommand(transcript, {
            signal,
            tool,
            hasCamera,
          });
          if (!isCurrent()) {
            return;
          }

          if (outcome.kind === 'rejected') {
            setState({ kind: 'pick', transcript, offered: outcome.offered });

            return;
          }

          if (outcome.kind === 'action') {
            perform(transcript, outcome.action, outcome.offered);

            return;
          }

          setState(null);
          showError(t(FAILED_MESSAGE.messageKey));
        } catch (error) {
          if (!isCurrent()) {
            return;
          }

          setState(null);
          if (error instanceof AiCancelledError) {
            return;
          }

          showError(
            describeAiError(error, (key, options) => t(key, options) as string, locale) ??
              (error instanceof AiCreditsError ? error.message : t(FAILED_MESSAGE.messageKey))
          );
        }
      };

      void run();
    },
    [hasCamera, locale, perform, showError, start, t]
  );

  const askCoach = useCallback(
    (transcript: string) => {
      close();
      openCoach({ composerText: transcript });
    },
    [close, openCoach]
  );

  const closeSavedSheet = useCallback(
    (saved: boolean) => {
      close();
      if (!saved) {
        showWrongTaskNotice();
      }
    },
    [close, showWrongTaskNotice]
  );

  const logMeal = useCallback(
    async ({ date, time, mealType, portionGrams, ingredients }: LogMealData) => {
      if (state?.kind !== 'mealReview') {
        return;
      }

      await logTrackedMeal({
        ingredients,
        date,
        mealType,
        portionGrams,
        mealName: state.review.meal.name,
        consumedTime: time,
      });
      mealSavedRef.current = true;
      showSnackbar(
        'success',
        singleFoodOf(ingredients)
          ? t('food.estimateReview.logged')
          : t('voiceInput.command.mealLogged')
      );
      router.navigate({
        pathname: NAV_DESTINATIONS.food.route,
        params: { date: formatLocalCalendarDayIso(date) },
      });
    },
    [router, showSnackbar, state, t]
  );

  const closeMealReview = useCallback(() => {
    close();
    if (!mealSavedRef.current) {
      showWrongTaskNotice();
    }
  }, [close, showWrongTaskNotice]);

  const cancel = useCallback(() => {
    close();
    if (state?.kind === 'workoutChoice') {
      showWrongTaskNotice();
    }
  }, [close, showWrongTaskNotice, state?.kind]);

  const cardioLogged = useCallback(() => {
    cardioSavedRef.current = true;
  }, []);

  const closeCardio = useCallback(() => {
    close();
    if (!cardioSavedRef.current) {
      showWrongTaskNotice();
    }
  }, [close, showWrongTaskNotice]);

  const value = useMemo(() => ({ ready, submit }), [ready, submit]);

  return (
    <VoiceCommandContext.Provider value={value}>
      {children}
      <VoiceCommandModal
        state={workoutLocked && state?.kind === 'workoutChoice' ? null : state}
        progress={ai.progress}
        onCancel={cancel}
        onAskCoach={askCoach}
        onPickTool={submit}
        onWeighInClose={closeSavedSheet}
        onBodyFatClose={closeSavedSheet}
        onMeasurementClose={closeSavedSheet}
        onLogMeal={logMeal}
        onMealReviewClose={closeMealReview}
        onPickWorkout={openWorkoutPreview}
        onCardioLogged={cardioLogged}
        onCardioClose={closeCardio}
      />
    </VoiceCommandContext.Provider>
  );
}

export function useVoiceCommands(): VoiceCommandContextType {
  return useContext(VoiceCommandContext);
}
