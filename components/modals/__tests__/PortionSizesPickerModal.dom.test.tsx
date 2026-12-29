import { render, waitFor } from '@testing-library/react';

import { PortionSizesPickerModal } from '@/components/modals/PortionSizesPickerModal';
import { FoodPortionService } from '@/database/services/FoodPortionService';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = {
    t: (key: string, options?: Record<string, string>) =>
      options?.items ? `${key}:${options.items}` : key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  };

  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (grams: number) => `${grams} g` }),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/database/services/FoodPortionService', () => ({
  FoodPortionService: {
    getPortionsPaginated: jest.fn(),
    getPortionUsageSummary: jest.fn(),
  },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/ScrollableChipRow', () => ({ ScrollableChipRow: () => null }));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('platework/src/components/TextInput', () => ({ TextInput: () => null }));
jest.mock('@/components/modals/CreateFoodPortionModal', () => ({
  CreateFoodPortionModal: () => null,
}));
jest.mock('platework/src/components/OptionsMultiSelector/OptionsMultiSelector', () => ({
  OptionsMultiSelector: ({
    options,
  }: {
    options: { id: string; label: string; description?: string }[];
  }) => (
    <ul>
      {options.map((option) => (
        <li key={option.id}>{`${option.label}|${option.description}`}</li>
      ))}
    </ul>
  ),
}));

const service = FoodPortionService as unknown as Record<string, jest.Mock>;

describe('PortionSizesPickerModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    service.getPortionsPaginated.mockResolvedValue([
      { id: 'custom-1', name: 'Bowl', resolvedSource: 'custom', gramWeight: 250 },
    ]);
    service.getPortionUsageSummary.mockResolvedValue({ foods: ['Oats'], meals: [] });
  });

  it('reads each custom portion’s usage once and renders without an update loop', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});

    render(<PortionSizesPickerModal visible onClose={() => {}} onConfirm={() => {}} />);

    await waitFor(() => expect(service.getPortionUsageSummary).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(service.getPortionUsageSummary).toHaveBeenCalledTimes(1);
    expect(service.getPortionUsageSummary).toHaveBeenCalledWith('custom-1');
    expect(errors.mock.calls.some((call) => String(call[0]).includes('Maximum update depth'))).toBe(
      false
    );
    errors.mockRestore();
  });
});
