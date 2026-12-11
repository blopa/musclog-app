import { useMemo } from 'react';

import { CreateMealModal } from '@/components/modals/CreateMealModal';
import { ExternalFoodLogModal } from '@/components/modals/ExternalFoodLogModal';
import { SavedForLaterModal } from '@/components/modals/SavedForLaterModal';
import type { MealType } from '@/database/models/NutritionLog';
import type { AddFoodSheetState } from '@/hooks/useAddFoodSheet';
import { useLocalToday } from '@/hooks/useLocalToday';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';

type AddFoodSheetModalsProps = {
  sheet: AddFoodSheetState;
  onLogged: () => void;
  onFirstNutritionLog: () => void;
  onFirstMealCreated?: () => void;
  logDate?: Date;
  mealType?: MealType;
  incomingFoodLog?: IncomingOpenLink | null;
  onExternalLogClosed?: () => void;
};

export function AddFoodSheetModals({
  sheet,
  onLogged,
  onFirstNutritionLog,
  onFirstMealCreated,
  logDate,
  mealType,
  incomingFoodLog,
  onExternalLogClosed,
}: AddFoodSheetModalsProps) {
  const todayMs = useLocalToday();
  const today = useMemo(() => new Date(todayMs), [todayMs]);

  return (
    <>
      <ExternalFoodLogModal
        visible={sheet.externalLog.visible}
        onClose={() => {
          sheet.externalLog.close();
          onExternalLogClosed?.();
        }}
        incoming={incomingFoodLog}
        logDate={logDate ?? today}
        initialMealType={mealType}
        onLogged={() => {
          onLogged();
          onFirstNutritionLog();
        }}
      />

      {/* eslint-disable-next-line local/no-sibling-modals -- opened one at a time, after the Add food sheet has closed */}
      <CreateMealModal
        visible={sheet.quickTrack.visible}
        onClose={sheet.quickTrack.close}
        mode="quickTrack"
        logDate={logDate}
        initialMealType={mealType}
        onTracked={() => {
          onLogged();
          sheet.quickTrack.close();
        }}
        onFirstNutritionLog={onFirstNutritionLog}
        onFirstMealCreated={onFirstMealCreated}
      />

      {/* eslint-disable-next-line local/no-sibling-modals -- opened one at a time, after the Add food sheet has closed */}
      <SavedForLaterModal
        visible={sheet.savedForLater.visible}
        onClose={sheet.savedForLater.close}
        onTracked={() => {
          onLogged();
          void sheet.refreshSavedMeals();
        }}
        initialMealType={mealType}
        initialDate={logDate}
      />
    </>
  );
}
