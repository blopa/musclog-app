/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { ProgressDateFilter } from '@/components/progress/ProgressDateFilter';
import type { DateRangePreset } from '@/hooks/useProgressData';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/lang/lang', () => ({ language: 'en-US', changeLanguage: jest.fn() }));
jest.mock('platework/src/components/ScrollableChipRow', () => ({
  ScrollableChipRow: ({
    tabs,
    activeTab,
    onTabChange,
  }: {
    tabs: { id: string; label: string }[];
    activeTab: string;
    onTabChange: (id: string) => void;
  }) => (
    <div>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={tab.id === activeTab}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: ({ label }: { label: string }) => <div>{label}</div>,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button type="button" onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('platework/src/components/ToggleInput', () => ({ ToggleInput: () => null }));

function Harness() {
  const [preset, setPreset] = useState<DateRangePreset>('30D');
  const [range, setRange] = useState<{ startDate: Date; endDate: Date } | null>(null);

  return (
    <div>
      <button type="button" onClick={() => setPreset('ALL')}>
        show-all-elsewhere
      </button>
      <ProgressDateFilter
        activePreset={preset}
        onPresetChange={setPreset}
        appliedRange={range}
        onApplyCustomRange={(startDate, endDate) => {
          setRange({ startDate, endDate });
          setPreset('custom');
        }}
        useWeeklyAverages={false}
        onToggleWeeklyAverages={jest.fn()}
      />
    </div>
  );
}

const tab = (label: string) => screen.getByRole('button', { name: label });

describe('ProgressDateFilter', () => {
  it('opens the custom editor without changing the applied preset', () => {
    render(<Harness />);

    fireEvent.click(tab('progress.custom'));

    expect(tab('progress.custom').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('progress.startDate')).toBeTruthy();
  });

  it('drops the custom highlight and fields when the screen shows another preset', () => {
    render(<Harness />);

    fireEvent.click(tab('progress.custom'));
    fireEvent.click(tab('progress.apply'));
    expect(tab('progress.custom').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(tab('show-all-elsewhere'));

    expect(tab('progress.custom').getAttribute('aria-pressed')).toBe('false');
    expect(tab('common.historyPeriod.all').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText('progress.startDate')).toBeNull();
  });
});
