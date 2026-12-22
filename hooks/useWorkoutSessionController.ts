import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import type { Units } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { WorkoutService } from '@/database/services/WorkoutService';
import {
  type SessionSetValues,
  WorkoutSessionService,
} from '@/database/services/WorkoutSessionService';
import { NotificationService } from '@/services/NotificationService';
import {
  clearActiveWorkoutLogId,
  clearRestTimerEndAt,
  getRestTimerEndAt,
  setRestTimerEndAt,
} from '@/utils/activeWorkoutStorage';
import { confirmHaptic, lightImpactHaptic, selectionHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';
import { resolveRestSeconds } from '@/utils/restTimer';
import { isPerformedWorkoutSet } from '@/utils/workoutSetCompletion';

const DRAFT_PERSIST_DEBOUNCE_MS = 400;

export type SessionDraft = {
  weight: string;
  reps: string;
  rir?: string;
  rpe?: string;
  partials?: string;
  weightUnits?: Units;
  weightLocale?: string;
};

export function useWorkoutSessionController(
  logId: string | undefined,
  sets: EnrichedWorkoutLogSet[],
  options: { autoRest: boolean; defaultRest: number; refresh: () => Promise<void> | void }
) {
  const [view, setView] = useState<'inline' | 'guided'>('guided');
  const [drafts, setDrafts] = useState<Record<string, Partial<SessionDraft>>>({});
  // The latest drafts, readable from a handler without going through a state updater: persisting
  // from inside an updater is a side effect React may run twice.
  const draftsRef = useRef(drafts);
  const [restEnd, setRestEnd] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState(0);
  const [restId, setRestId] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null | undefined>();
  const lock = useRef(false);
  const writeQueue = useRef(Promise.resolve());
  const key = logId ? `workout_drafts_${logId}` : null;
  useEffect(() => {
    let live = true;
    Promise.all([
      SettingsService.get(SETTINGS.workoutView),
      logId ? getRestTimerEndAt(logId) : Promise.resolve(null),
      key ? AsyncStorage.getItem(key) : Promise.resolve(null),
    ])
      .then(([value, timer, raw]) => {
        if (!live) {
          return;
        }

        setView(value);
        setNow(Date.now());
        setRestEnd(timer);
        setRestTotal(timer ? Math.max(0, Math.ceil((timer - Date.now()) / 1000)) : 0);
        let stored: Record<string, Partial<SessionDraft>> = {};
        if (raw) {
          try {
            stored = JSON.parse(raw);
          } catch {
            stored = {};
          }
        }

        draftsRef.current = stored;
        setDrafts(stored);
        setLoadedKey(key);
      })
      .catch((e) => {
        if (!live) {
          return;
        }

        setError(e);
        setLoadedKey(key);
      });
    return () => {
      live = false;
    };
  }, [logId, key]);
  useEffect(() => {
    if (restEnd == null) {
      return;
    }

    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= restEnd) {
        clearInterval(timer);
      }
    };

    const timer = setInterval(tick, 1000);
    const subscription = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [restEnd]);

  useEffect(() => {
    NotificationService.setRestCueVisible(true);
    return () => NotificationService.setRestCueVisible(false);
  }, []);

  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persist = (next: Record<string, Partial<SessionDraft>>) => {
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }

    if (key) {
      writeQueue.current = writeQueue.current
        .catch(() => {})
        .then(() => AsyncStorage.setItem(key, JSON.stringify(next)));
    }
  };

  const flushPersist = () => {
    if (persistTimer.current) {
      persist(draftsRef.current);
    }
  };

  const flush = useEffectEvent(flushPersist);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        flush();
      }
    });
    return () => {
      subscription.remove();
      flush();
    };
  }, []);
  const commitDrafts = (next: Record<string, Partial<SessionDraft>>) => {
    draftsRef.current = next;
    setDrafts(next);
    persist(next);
  };

  const edit = (id: string, patch: Partial<SessionDraft>) => {
    const next = { ...draftsRef.current, [id]: { ...draftsRef.current[id], ...patch } };
    draftsRef.current = next;
    setDrafts(next);
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
    }

    persistTimer.current = setTimeout(() => persist(draftsRef.current), DRAFT_PERSIST_DEBOUNCE_MS);
  };

  const changeView = async (value: 'inline' | 'guided') => {
    setView(value);
    try {
      await SettingsService.set(SETTINGS.workoutView, value);
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    }
  };

  const safely = async (context: string, action: () => Promise<void>) => {
    try {
      await action();
    } catch (e) {
      handleError(e, `workout-session.${context}`, { showSnackbar: false });
    }
  };

  const startRest = (seconds: number) =>
    safely('startRest', async () => {
      if (!logId) {
        return;
      }

      const end = Date.now() + seconds * 1000;
      setNow(Date.now());
      setRestEnd(end);
      setRestTotal(seconds);
      setRestId((id) => id + 1);
      await setRestTimerEndAt(logId, end);
      await NotificationService.scheduleRestTimerNotification(seconds, logId);
    });

  const adjustRest = (deltaSeconds: number) =>
    safely('adjustRest', async () => {
      if (!logId || !restEnd) {
        return;
      }

      const remaining = Math.max(1, Math.ceil((restEnd - Date.now()) / 1000) + deltaSeconds);
      const end = Date.now() + remaining * 1000;
      setNow(Date.now());
      setRestEnd(end);
      setRestTotal((total) => Math.max(remaining, total + deltaSeconds));
      await setRestTimerEndAt(logId, end);
      await NotificationService.cancelRestTimerNotification();
      await NotificationService.scheduleRestTimerNotification(remaining, logId);
    });

  const stopRest = () =>
    safely('stopRest', async () => {
      setRestEnd(null);
      await clearRestTimerEndAt();
      await NotificationService.cancelRestTimerNotification();
    });

  const clearPersistedDrafts = async () => {
    if (persistTimer.current) {
      clearTimeout(persistTimer.current);
      persistTimer.current = null;
    }

    await writeQueue.current;
    if (key) {
      await AsyncStorage.removeItem(key);
    }

    draftsRef.current = {};
    setDrafts({});
  };

  const run = async (
    action: () => Promise<void>,
    { refresh = true }: { refresh?: boolean } = {}
  ): Promise<boolean> => {
    if (!logId || lock.current) {
      return false;
    }

    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
      if (refresh) {
        await options.refresh();
      }

      return true;
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
      handleError(e, 'workout-session.action', { showSnackbar: false });
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const complete = (
    id: string,
    values: SessionSetValues,
    { autoRest = options.autoRest }: { autoRest?: boolean } = {}
  ) =>
    run(async () => {
      const set = sets.find((s) => s.id === id);
      if (!set) {
        return;
      }

      if (isPerformedWorkoutSet(set)) {
        await WorkoutSessionService.saveSet(logId!, id, 'planned');
        selectionHaptic();
        return;
      }

      await WorkoutSessionService.saveSet(logId!, id, 'performed', values);
      confirmHaptic();
      const next = { ...draftsRef.current };
      delete next[id];
      commitDrafts(next);
      if (autoRest) {
        await startRest(resolveRestSeconds(set.restTimeAfter, options.defaultRest));
      }
    });

  const skip = (id: string) =>
    run(async () => {
      await WorkoutSessionService.saveSet(logId!, id, 'skipped');
      lightImpactHaptic();
    });

  const unskip = (id: string) =>
    run(async () => {
      await WorkoutSessionService.saveSet(logId!, id, 'planned');
      selectionHaptic();
    });

  const clearValueDrafts = (logExerciseId: string) => {
    const affected = new Set(
      sets
        .filter((set) => set.logExerciseId === logExerciseId && set.completionStatus === 'planned')
        .map((set) => set.id)
    );
    const next = { ...draftsRef.current };
    for (const id of affected) {
      if (!next[id]) {
        continue;
      }

      const effort = { ...next[id] };
      delete effort.weight;
      delete effort.reps;
      if (Object.keys(effort).length) {
        next[id] = effort;
      } else {
        delete next[id];
      }
    }

    commitDrafts(next);
  };

  const revert = (logExerciseId: string) =>
    run(async () => {
      await WorkoutProgressionService.revertStartAdjustment(logExerciseId);
      clearValueDrafts(logExerciseId);
    });

  const finish = () =>
    run(async () => {
      if (!(await WorkoutService.isWorkoutCompleted(logId!))) {
        await WorkoutService.completeWorkout(logId!);
      }

      await stopRest();
      await clearPersistedDrafts();
    });

  const discard = () =>
    run(
      async () => {
        await WorkoutService.deleteWorkoutLog(logId!);
        await Promise.all([stopRest(), clearActiveWorkoutLogId()]);
        await clearPersistedDrafts();
      },
      { refresh: false }
    );

  return {
    view,
    changeView,
    drafts,
    edit,
    complete,
    skip,
    unskip,
    revert,
    clearValueDrafts,
    finish,
    discard,
    startRest,
    stopRest,
    adjustRest,
    restTotal,
    restId,
    busy: busy || loadedKey !== key,
    error,
    defaultRest: options.defaultRest,
    restSeconds: restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0,
  };
}
