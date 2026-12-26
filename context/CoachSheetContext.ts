import { createContext, type ReactNode, useContext } from 'react';

import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';

export type CoachSheetHost =
  { renderSheet: (onClose: () => void) => ReactNode } | { revealCoach: () => void };

export const CoachSheetContext = createContext<CoachSheetHost | null>(null);

export function useCoachSheet(hostVisible: boolean) {
  const host = useContext(CoachSheetContext);
  const [isShown, setIsShown] = useSubModalVisibility(hostVisible);

  const showCoach = () => {
    if (host && 'revealCoach' in host) {
      host.revealCoach();
      return;
    }

    setIsShown(true);
  };

  return {
    canShowCoach: host !== null,
    showCoach,
    coachSheet:
      isShown && host && 'renderSheet' in host ? host.renderSheet(() => setIsShown(false)) : null,
  };
}
