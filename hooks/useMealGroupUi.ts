import { useState } from 'react';

import type { MealGroup } from '@/components/nutrition/foodTypes';
import { closeMenuDialog } from '@/hooks/closeMenuDialog';

type MealGroupDialog = null | 'menu' | 'details';

export function useMealGroupUi() {
  const [selectedMealGroup, setSelectedMealGroup] = useState<MealGroup | null>(null);
  const [dialog, setDialog] = useState<MealGroupDialog>(null);

  const clearGroup = () => setSelectedMealGroup(null);

  return {
    selectedMealGroup,
    selectedMealGroupForDetails: dialog === 'details' ? selectedMealGroup : null,
    isMealGroupMenuVisible: dialog === 'menu',
    isMealGroupDetailsVisible: dialog === 'details',
    handleMealGroupMenuPress: (group: MealGroup) => {
      setSelectedMealGroup(group);
      setDialog('menu');
    },
    handleMealGroupCardPress: (group: MealGroup) => {
      setSelectedMealGroup(group);
      setDialog('details');
    },
    closeMealGroupMenu: (clearSelection = false) => {
      closeMenuDialog(setDialog);
      if (clearSelection) {
        clearGroup();
      }
    },
    closeMealGroupDetails: () => {
      setDialog(null);
      clearGroup();
    },
    clearSelectedMealGroup: clearGroup,
  };
}
