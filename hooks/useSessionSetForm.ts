import { useEffect, useRef, useState } from 'react';

import type { Units } from '@/constants/settings';
import type { CurrentSetData } from '@/hooks/useActiveWorkout';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';

const storedSetKey = ({ set }: CurrentSetData) =>
  `${set.id}|${set.weight}|${set.reps}|${set.partials}|${set.repsInReserve}`;

export function useSessionSetForm(currentSetData: CurrentSetData | null, units: Units) {
  const [weight, setWeight] = useState(0);
  const [reps, setReps] = useState(0);
  const [partials, setPartials] = useState(0);
  const [repsInReserve, setRepsInReserve] = useState(0);
  const [isStatsDataLoaded, setIsStatsDataLoaded] = useState(false);
  const syncedRef = useRef<{ key: string; units: Units } | null>(null);

  useEffect(() => {
    const synced = syncedRef.current;
    const key = currentSetData ? storedSetKey(currentSetData) : null;
    syncedRef.current = key === null ? null : { key, units };

    const syncFormInputs = () => {
      if (!currentSetData) {
        setIsStatsDataLoaded(false);
        return;
      }

      if (synced && synced.key === key && synced.units !== units) {
        setWeight((shown) => kgToDisplay(displayToKg(shown, synced.units), units));
        return;
      }

      setWeight(kgToDisplay(currentSetData.set.weight ?? 0, units));
      setReps(currentSetData.set.reps ?? 0);
      setPartials(currentSetData.set.partials || 0);
      setRepsInReserve(currentSetData.set.repsInReserve ?? 0);
      setIsStatsDataLoaded(true);
    };

    syncFormInputs();
  }, [currentSetData, units]);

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
