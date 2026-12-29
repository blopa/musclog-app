import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { type Dispatch, type SetStateAction, useState } from 'react';

export function useSubModalVisibility(
  parentVisible: boolean
): [boolean, Dispatch<SetStateAction<boolean>>] {
  return useSubModalState(parentVisible, false);
}

export function useSubModalState<T>(
  parentVisible: boolean,
  initial: T
): [T, Dispatch<SetStateAction<T>>] {
  const [closedValue] = useState(initial);

  return useKeyedState<T>(
    (previous) => (previous && parentVisible ? previous.value : closedValue),
    [parentVisible]
  );
}
