import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WeightOutlookInfo } from '@/components/progress/WeightOutlookInfo';
import { useWeightOutlook } from '@/hooks/useWeightOutlook';

const mockTheme = () => require('@/theme').THEMES['kinetic-scope'];

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => mockTheme() }));
jest.mock('@/hooks/useWeightOutlook', () => ({ useWeightOutlook: jest.fn() }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatRoundedDecimal: (value: number) => String(value) }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}));
jest.mock('@/utils/calendarDate', () => ({
  formatUtcNormalizedDayIntl: () => 'Dec 24',
  formatUtcNormalizedDayWithYearIntl: () => 'Dec 24, 2026',
}));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ children, visible }: { children: ReactNode; visible: boolean }) =>
    visible ? children : null,
}));

const mockOutlook = (outlook: Partial<ReturnType<typeof useWeightOutlook>>) =>
  jest.mocked(useWeightOutlook).mockReturnValue({ jump: null, forecast: null, ...outlook });

const notMoving = { status: 'notMoving', targetKg: 75 } as const;

describe('WeightOutlookInfo', () => {
  it('draws no button when there is nothing to say', () => {
    mockOutlook({});
    render(<WeightOutlookInfo showForecast />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps the note closed until the button is pressed', () => {
    mockOutlook({ forecast: notMoving });
    render(<WeightOutlookInfo showForecast />);

    expect(screen.queryByText('progress.weightOutlook.notMoving')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'common.a11y.moreInfo' }));

    expect(screen.getByText('progress.weightOutlook.notMoving')).toBeTruthy();
  });

  it('leaves the forecast out where it is not asked for', () => {
    mockOutlook({ forecast: notMoving });
    render(<WeightOutlookInfo />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
