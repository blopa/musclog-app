import { useCallback, useEffect, useRef, useState } from 'react';

import type { MealType } from '@/database/models/NutritionLog';
import { useVoiceActions, useVoiceTask } from '@/hooks/useVoiceActions';
import type { VoiceAction } from '@/utils/voiceCommand/types';

export type VoiceCopyScope = Pick<
  Extract<VoiceAction, { kind: 'copyMeal' }>,
  'sourceDay' | 'meals'
>;

type DiaryVoiceHandlers = {
  setSelectedDate: (date: Date) => void;
  selectMealType: (mealType: MealType) => void;
  openCopyDay: () => void;
  openFoodSearch: (tab: 'all', query: string) => void;
  isTaskOpen: boolean;
};

const DIARY_KINDS = ['copyMeal', 'searchFood'] as const;

export function useDiaryVoiceActions(handlers: DiaryVoiceHandlers) {
  const [copyScope, setCopyScope] = useState<VoiceCopyScope | null>(null);
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });
  const { begin, forget } = useVoiceTask(handlers.isTaskOpen);

  useVoiceActions(DIARY_KINDS, (action) => {
    const { setSelectedDate, selectMealType, openCopyDay, openFoodSearch } = handlersRef.current;
    begin();
    if (action.kind === 'copyMeal') {
      setSelectedDate(action.targetDay);
      setCopyScope({ sourceDay: action.sourceDay, meals: action.meals });
      openCopyDay();

      return;
    }

    setSelectedDate(action.day);
    selectMealType(action.mealType);
    openFoodSearch('all', action.query);
  });

  const openWholeCopyDay = useCallback(() => {
    setCopyScope(null);
    forget();
    handlersRef.current.openCopyDay();
  }, [forget]);

  return { copyScope, openWholeCopyDay };
}
