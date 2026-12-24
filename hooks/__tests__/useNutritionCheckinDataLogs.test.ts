import { renderHook, waitFor } from '@testing-library/react';

import { NutritionCheckinService } from '@/database/services/NutritionCheckinService';
import { useNutritionCheckinDataLogs } from '@/hooks/useNutritionCheckinDataLogs';

jest.mock('@/database/services/NutritionCheckinService', () => ({
  NutritionCheckinService: { getHistory: jest.fn() },
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').fr,
}));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { status: { info: 'blue' }, tint: { info10: 'lightblue' } } }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { first: string; second: string }) => {
      if (key === 'common.joinBullet' && values) {
        return `${values.first} • ${values.second}`;
      }

      return key === 'settings.visualSettings.navItems.checkin' ? 'Check-in' : key;
    },
  }),
}));

it('writes an old check-in date and its name day-first in French', async () => {
  jest.mocked(NutritionCheckinService.getHistory).mockResolvedValue([
    {
      id: 'old',
      checkinDate: new Date(2025, 2, 14).getTime(),
      targetWeight: 80,
      targetBodyFat: null,
      status: 'pending',
    },
  ] as any);

  const hook = renderHook(() => useNutritionCheckinDataLogs());
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));

  const group = hook.result.current.dayGroups[0];
  expect(group.date).toBe('14 mars 2025');
  expect(group.items[0].name).toBe('Check-in • 14 mars 2025');
  hook.unmount();
});
