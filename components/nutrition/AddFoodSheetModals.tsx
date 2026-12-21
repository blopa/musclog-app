import { useMemo } from 'react';

import { CreateMealModal } from '@/components/modals/CreateMealModal';
import { ExternalFoodLogModal } from '@/components/modals/ExternalFoodLogModal';
import { FoodMealTrackingDetailsModal } from '@/components/modals/FoodMealTrackingDetailsModal';
import { SavedForLaterModal } from '@/components/modals/SavedForLaterModal';
import type { AddFoodSheetState } from '@/hooks/useAddFoodSheet';
import { useLocalToday } from '@/hooks/useLocalToday';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';

type AddFoodSheetModalsProps = {
  sheet: AddFoodSheetState;
  onLogged: () => void;
  onFirstNutritionLog: () => void;
  onFirstMealCreated?: () => void;
  logDate?: Date;
  incomingFoodLog?: IncomingOpenLink | null;
  onExternalLogClosed?: () => void;
};

export function AddFoodSheetModals({
  sheet,
  onLogged,
  onFirstNutritionLog,
  onFirstMealCreated,
  logDate,
  incomingFoodLog,
  onExternalLogClosed,
}: AddFoodSheetModalsProps) {
  const todayMs = useLocalToday();
  const today = useMemo(() => new Date(todayMs), [todayMs]);

  const panel = sheet.panel;

  if (!panel) {
    return null;
  }

  switch (panel.kind) {
    case 'favorite':
      return (
        <FoodMealTrackingDetailsModal
          visible
          meal={panel.meal}
          initialMealType={panel.mealType}
          initialDate={logDate ?? today}
          onClose={sheet.closePanel}
          onFoodTracked={() => {
            sheet.stayClosed();
            onLogged();
          }}
          onNutritionLogTracked={onFirstNutritionLog}
        />
      );
    case 'externalLog':
      return (
        <ExternalFoodLogModal
          visible
          onClose={() => {
            sheet.closePanel();
            onExternalLogClosed?.();
          }}
          incoming={incomingFoodLog}
          logDate={logDate ?? today}
          initialMealType={panel.mealType}
          onLogged={() => {
            sheet.stayClosed();
            onLogged();
            onFirstNutritionLog();
          }}
        />
      );
    case 'quickTrack':
      return (
        <CreateMealModal
          visible
          onClose={sheet.closePanel}
          mode="quickTrack"
          logDate={logDate}
          initialMealType={panel.mealType}
          onTracked={() => {
            onLogged();
            sheet.completePanel();
          }}
          onFirstNutritionLog={onFirstNutritionLog}
          onFirstMealCreated={onFirstMealCreated}
        />
      );
    case 'savedForLater':
      return (
        <SavedForLaterModal
          visible
          onClose={() => {
            sheet.closePanel();
            void sheet.refreshSavedMeals();
          }}
          onTracked={() => {
            sheet.stayClosed();
            onLogged();
            void sheet.refreshSavedMeals();
          }}
          initialMealType={panel.mealType}
          initialDate={logDate}
        />
      );
  }
}
