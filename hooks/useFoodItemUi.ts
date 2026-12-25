import { useState } from 'react';

import type { ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import { closeMenuDialog } from '@/hooks/closeMenuDialog';

type FoodDialog = null | 'menu' | 'details';

export function useFoodItemUi() {
  const [selectedFoodItem, setSelectedFoodItem] = useState<ResolvedLogEntry | null>(null);
  const [selectedFoodLogDetails, setSelectedFoodLogDetails] = useState<ResolvedLogEntry | null>(
    null
  );
  const [dialog, setDialog] = useState<FoodDialog>(null);
  const [isDuplicateMode, setIsDuplicateMode] = useState(false);

  const resetSelection = () => {
    setSelectedFoodItem(null);
    setIsDuplicateMode(false);
  };

  return {
    selectedFoodItem,
    selectedFoodLogDetails,
    isDuplicateMode,
    isFoodMenuVisible: dialog === 'menu',
    isFoodDetailsModalVisible: dialog === 'details',
    handleFoodCardPress: (entry: ResolvedLogEntry) => setSelectedFoodLogDetails(entry),
    handleFoodMenuPress: (entry: ResolvedLogEntry) => {
      setSelectedFoodItem(entry);
      setDialog('menu');
    },
    openEdit: () => {
      setIsDuplicateMode(false);
      setDialog('details');
    },
    openDuplicate: () => {
      setIsDuplicateMode(true);
      setDialog('details');
    },
    closeFoodDetails: () => {
      setDialog(null);
      resetSelection();
    },
    closeFoodMenu: (clearSelection = false) => {
      closeMenuDialog(setDialog);
      if (clearSelection) {
        resetSelection();
      }
    },
    closeFoodLogDetails: () => setSelectedFoodLogDetails(null),
  };
}
