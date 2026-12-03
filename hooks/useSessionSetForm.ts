import { useState } from 'react';

import type { Units } from '@/constants/settings';
import type { CurrentSetData } from '@/hooks/useActiveWorkout';
import { displayToKg, kgToDisplay } from '@/utils/unitConversion';

const storedSetKey = ({ set }: CurrentSetData) =>
  `${set.id}|${set.weight}|${set.reps}|${set.partials}|${set.repsInReserve}`;

type SyncedSet = { data: CurrentSetData | null; units: Units };

export function useSessionSetForm(currentSetData: CurrentSetData | null, units: Units) {
  const [weight, setWeight] = useState(0);
  const [reps, setReps] = useState(0);
  const [partials, setPartials] = useState(0);
  const [repsInReserve, setRepsInReserve] = useState(0);
  const [isStatsDataLoaded, setIsStatsDataLoaded] = useState(false);
  const [synced, setSynced] = useState<SyncedSet | null>(null);

  if (synced === null || synced.data !== currentSetData || synced.units !== units) {
    const previous = synced?.data ? { key: storedSetKey(synced.data), units: synced.units } : null;
    setSynced({ data: currentSetData, units });

    if (!currentSetData) {
      setIsStatsDataLoaded(false);
    } else if (
      previous &&
      previous.key === storedSetKey(currentSetData) &&
      previous.units !== units
    ) {
      setWeight((shown) => kgToDisplay(displayToKg(shown, previous.units), units));
    } else {
      setWeight(kgToDisplay(currentSetData.set.weight ?? 0, units));
      setReps(currentSetData.set.reps ?? 0);
      setPartials(currentSetData.set.partials || 0);
      setRepsInReserve(currentSetData.set.repsInReserve ?? 0);
      setIsStatsDataLoaded(true);
    }
  }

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
