/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen } from '@testing-library/react';

import { DayLogSummary } from '@/components/cycle/DayLogSummary';
import type { CycleDayLogDto } from '@/utils/cycle/types';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ iconSize: { sm: 16 }, colors: { accent: { primary: '#0f0' } } }),
}));

jest.mock('@/hooks/useSettings', () => ({ useSettings: () => ({ units: 'metric' }) }));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: String, formatDecimal: String }),
}));

jest.mock('lucide-react-native', () => ({ Pencil: () => null, Plus: () => null }));

jest.mock('platework/src/skin/SkinBox', () => ({
  SkinPressable: ({
    children,
    onPress,
    accessibilityLabel,
  }: {
    children: React.ReactNode;
    onPress: () => void;
    accessibilityLabel: string;
  }) => (
    <button aria-label={accessibilityLabel} onClick={onPress}>
      {children}
    </button>
  ),
}));

describe('DayLogSummary', () => {
  it('offers to add details on an empty day', () => {
    const onEdit = jest.fn();
    render(<DayLogSummary log={undefined} onEdit={onEdit} />);
    fireEvent.click(screen.getByRole('button', { name: 'cycle.daySheet.addDetails' }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.getByText('cycle.daySheet.nothingLogged')).toBeTruthy();
  });

  it('is one button that reads out everything logged', () => {
    render(
      <DayLogSummary
        log={{ symptoms: [], pain: 3, note: 'Tired' } as unknown as CycleDayLogDto}
        mood={3}
        onEdit={jest.fn()}
      />
    );
    const row = screen.getByRole('button');
    expect(row.getAttribute('aria-label')).toMatch(
      /^cycle\.daySheet\.edit\. cycle\.personalize\.goals\.mood: .+\. cycle\.daySheet\.pain: 3\/10\. Tired$/
    );
    expect(screen.getByText('3/10')).toBeTruthy();
    expect(screen.queryByText('cycle.daySheet.nothingLogged')).toBeNull();
  });
});
