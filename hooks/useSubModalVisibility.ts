import { useState } from 'react';

export function useSubModalVisibility(
  parentVisible: boolean
): [boolean, React.Dispatch<React.SetStateAction<boolean>>] {
  return useSubModalState(parentVisible, false);
}

export function useSubModalState<T>(
  parentVisible: boolean,
  initial: T
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [closedState] = useState(initial);
  const [state, setState] = useState<T>(closedState);

  const [wasVisible, setWasVisible] = useState(parentVisible);
  if (wasVisible !== parentVisible) {
    setWasVisible(parentVisible);
    if (!parentVisible) {
      setState(closedState);
    }
  }

  return [state, setState];
}
