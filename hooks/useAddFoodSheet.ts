import { useCallback, useEffect, useState } from 'react';

import { SavedForLaterService } from '@/database/services/SavedForLaterService';
import { handleError } from '@/utils/handleError';

export function useAddFoodSheet(sheetVisible: boolean) {
  const [isQuickTrackVisible, setIsQuickTrackVisible] = useState(false);
  const [isExternalLogVisible, setIsExternalLogVisible] = useState(false);
  const [isSavedForLaterVisible, setIsSavedForLaterVisible] = useState(false);
  const [hasSavedMeals, setHasSavedMeals] = useState(false);

  const refreshSavedMeals = useCallback(async () => {
    try {
      setHasSavedMeals(await SavedForLaterService.hasAnyGroups());
    } catch (error) {
      handleError(error, 'useAddFoodSheet.refreshSavedMeals', { showSnackbar: false });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    SavedForLaterService.hasAnyGroups()
      .then((hasGroups) => {
        if (!cancelled) {
          setHasSavedMeals(hasGroups);
        }
      })
      .catch((error: unknown) =>
        handleError(error, 'useAddFoodSheet.initialSavedMeals', { showSnackbar: false })
      );

    return () => {
      cancelled = true;
    };
  }, [sheetVisible]);

  const openQuickTrack = useCallback(() => setIsQuickTrackVisible(true), []);
  const closeQuickTrack = useCallback(() => setIsQuickTrackVisible(false), []);
  const openExternalLog = useCallback(() => setIsExternalLogVisible(true), []);
  const closeExternalLog = useCallback(() => setIsExternalLogVisible(false), []);
  const openSavedForLater = useCallback(() => setIsSavedForLaterVisible(true), []);
  const closeSavedForLater = useCallback(() => setIsSavedForLaterVisible(false), []);

  return {
    rows: {
      hasSavedMeals,
      onTrackFromSavedPress: openSavedForLater,
      onQuickTrackMealPress: openQuickTrack,
      onTrackWithExternalAiPress: openExternalLog,
    },
    quickTrack: { visible: isQuickTrackVisible, close: closeQuickTrack },
    externalLog: { visible: isExternalLogVisible, open: openExternalLog, close: closeExternalLog },
    savedForLater: { visible: isSavedForLaterVisible, close: closeSavedForLater },
    refreshSavedMeals,
  };
}

export type AddFoodSheetState = ReturnType<typeof useAddFoodSheet>;
