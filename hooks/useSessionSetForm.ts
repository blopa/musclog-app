import type { Units } from '@/constants/settings';
import type { CurrentSetData } from '@/hooks/useActiveWorkout';
import { type KeyedStatePrevious, useKeyedState } from '@/hooks/useKeyedState';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';

const storedSetKey = ({ set }: CurrentSetData) =>
  `${set.id}|${set.weight}|${set.reps}|${set.partials}|${set.repsInReserve}`;

type SetSync =
  | { kind: 'clear' }
  | { kind: 'convert'; fromUnits: Units }
  | { kind: 'load'; set: CurrentSetData['set'] };

function setSync(
  previousDeps: readonly unknown[] | undefined,
  data: CurrentSetData | null,
  units: Units
): SetSync {
  if (!data) {
    return { kind: 'clear' };
  }

  const before = previousDeps?.[0] as CurrentSetData | null | undefined;
  const fromUnits = previousDeps?.[1] as Units | undefined;

  return before && fromUnits && fromUnits !== units && storedSetKey(before) === storedSetKey(data)
    ? { kind: 'convert', fromUnits }
    : { kind: 'load', set: data.set };
}

export function useSessionSetForm(currentSetData: CurrentSetData | null, units: Units) {
  const deps = [currentSetData, units];
  const syncFor = (previous: KeyedStatePrevious<unknown> | undefined) =>
    setSync(previous?.deps, currentSetData, units);
  const fromSet = <T>(
    previous: KeyedStatePrevious<T> | undefined,
    pick: (set: CurrentSetData['set']) => T,
    empty: T
  ): T => {
    const sync = syncFor(previous);
    return sync.kind === 'load' ? pick(sync.set) : (previous?.value ?? empty);
  };

  const [weight, setWeight] = useKeyedState<number>((previous) => {
    const sync = syncFor(previous);

    if (sync.kind === 'load') {
      return kgToDisplay(sync.set.weight ?? 0, units);
    }

    if (sync.kind === 'convert' && previous) {
      return kgToDisplay(displayToKg(previous.value, sync.fromUnits), units);
    }

    return previous?.value ?? 0;
  }, deps);
  const [reps, setReps] = useKeyedState<number>(
    (previous) => fromSet(previous, (set) => set.reps ?? 0, 0),
    deps
  );
  const [partials, setPartials] = useKeyedState<number>(
    (previous) => fromSet(previous, (set) => set.partials || 0, 0),
    deps
  );
  const [repsInReserve, setRepsInReserve] = useKeyedState<number>(
    (previous) => fromSet(previous, (set) => set.repsInReserve ?? 0, 0),
    deps
  );
  const [isStatsDataLoaded] = useKeyedState<boolean>((previous) => {
    const sync = syncFor(previous);

    if (sync.kind === 'convert') {
      return previous?.value ?? false;
    }

    return sync.kind === 'load';
  }, deps);

  return {
    weight,
    setWeight,
    reps,
    setReps,
    partials,
    setPartials,
    repsInReserve,
    setRepsInReserve,
    isStatsDataLoaded,
  };
}
