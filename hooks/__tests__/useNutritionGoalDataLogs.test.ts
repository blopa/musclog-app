import { renderHook, waitFor } from '@testing-library/react';
import { useNutritionGoalDataLogs } from '@/hooks/useNutritionGoalDataLogs';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';

jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getGoalsHistory: jest.fn() },
}));
jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolve: jest.fn() },
}));
jest.mock('@/database/models/NutritionGoal', () => ({ __esModule: true, default: class {} }));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').fr,
}));
const mockTheme = {
  colors: { status: { purple: 'purple' }, tint: { purple10: 'lightpurple' } },
};
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => mockTheme,
}));
const mockTranslate = (key: string, values?: Record<string, string>) => {
  const translations: Record<string, string> = {
    'goalsManagement.manageGoalData.phaseMaintain': 'Maintien',
    'weeklyReview.modes.weekly': 'Hebdomadaire',
    'nutritionGoals.dynamicBadge': 'Dynamique',
    'goalsManagement.manageGoalData.goalName': '{{date}} / {{phase}}',
    'goalsManagement.manageGoalData.goalNameWithMode': '{{date}} / {{phase}} / {{mode}}',
  };
  return (translations[key] ?? key).replace(
    /{{(\w+)}}/g,
    (_, name: string) => values?.[name] ?? ''
  );
};
jest.mock('react-i18next', () => ({
  ...jest.requireActual('react-i18next'),
  useTranslation: () => ({ t: mockTranslate }),
}));

it('shows resolved weekly targets in the goal list and resolves archived goals at their historical date', async () => {
  const current = {
    id: 'current',
    createdAt: Date.now(),
    effectiveUntil: null,
    totalCalories: 2100,
    targetMode: 'weekly',
    eatingPhase: 'maintain',
  };
  const archived = {
    ...current,
    id: 'archived',
    createdAt: Date.now() - 86400000,
    effectiveUntil: Date.now(),
  };
  jest.mocked(NutritionGoalService.getGoalsHistory).mockResolvedValue([current, archived] as any);
  jest.mocked(NutritionTargetService.resolve).mockImplementation(
    async (goal) =>
      ({
        totalCalories: goal.id === 'current' ? 2300 : 2100,
        mode: 'weekly',
        isDynamic: false,
      }) as any
  );
  const hook = renderHook(() => useNutritionGoalDataLogs());
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  const items = hook.result.current.dayGroups.flatMap((g) => g.items);
  expect(items.find((i) => i.id === 'current')?.goalCalories).toBe(2300);
  expect(items.find((i) => i.id === 'archived')?.goalCalories).toBe(2100);
  expect(NutritionTargetService.resolve).toHaveBeenCalledWith(
    archived,
    new Date(archived.createdAt)
  );
  hook.unmount();
});

it('uses localized ordering and dates for ordinary, weekly and dynamic goals', async () => {
  const createdAt = new Date(2020, 0, 2).getTime();
  const goals = ['ordinary', 'weekly', 'dynamic'].map((id) => ({
    id,
    createdAt,
    effectiveUntil: null,
    eatingPhase: 'maintain',
  }));
  jest.mocked(NutritionGoalService.getGoalsHistory).mockResolvedValue(goals as any);
  jest.mocked(NutritionTargetService.resolve).mockImplementation(
    async (goal) =>
      ({
        totalCalories: 2000,
        mode: goal.id === 'weekly' ? 'weekly' : 'fixed',
        isDynamic: goal.id === 'dynamic',
      }) as any
  );
  const hook = renderHook(() => useNutritionGoalDataLogs());
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  const group = hook.result.current.dayGroups[0];
  expect(group.date).toBe('02/01/2020');
  expect(group.items.map((item) => item.name)).toEqual([
    '02/01/2020 / Maintien',
    '02/01/2020 / Maintien / Hebdomadaire',
    '02/01/2020 / Maintien / Dynamique',
  ]);
  hook.unmount();
});
