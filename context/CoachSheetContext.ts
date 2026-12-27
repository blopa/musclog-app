import { createContext, type ReactNode, useContext } from 'react';

import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';

export type RenderCoachSheet = (onClose: () => void) => ReactNode;

export const CoachSheetContext = createContext<RenderCoachSheet | null>(null);

export function useCoachSheet(hostVisible: boolean, revealCoach?: () => void) {
  const renderSheet = useContext(CoachSheetContext);
  const [isShown, setIsShown] = useSubModalVisibility(hostVisible);

  return {
    canShowCoach: revealCoach !== undefined || renderSheet !== null,
    showCoach: revealCoach ?? (() => setIsShown(true)),
    coachSheet: isShown && renderSheet ? renderSheet(() => setIsShown(false)) : null,
  };
}
