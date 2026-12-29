/**
 * @jest-environment jsdom
 */
import { render, screen } from '@testing-library/react';

import { PeriodHistoryList } from '@/components/cycle/PeriodHistoryList';
import type { CycleHistoryEntry, CyclePeriodDto } from '@/utils/cycle/types';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: Record<string, string>) =>
      key === 'common.joinDot'
        ? `${values?.first} · ${values?.second}`
        : [key, values?.days].filter(Boolean).join(' '),
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ colors: { rose: { brand: '#f00' }, tint: { rose10: '#fee' } } }),
}));

jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));

jest.mock('platework/src/skin/SkinBox', () => ({
  SkinPressable: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/components/theme/EmptyStateCard', () => ({ EmptyStateCard: () => null }));

const start = new Date(2026, 11, 9).getTime();
const end = new Date(2026, 11, 13).getTime();

function renderList(endKind: CyclePeriodDto['endKind'], entry: Partial<CycleHistoryEntry> = {}) {
  render(
    <PeriodHistoryList
      periods={[{ id: 'p1', startDate: start, endDate: end, endKind } as CyclePeriodDto]}
      history={[{ start, durationDays: 5, durationKnown: true, status: 'used', ...entry }]}
      onEdit={jest.fn()}
      onLogPast={jest.fn()}
    />
  );
}

describe('PeriodHistoryList', () => {
  it('names the period length', () => {
    renderList('logged');
    expect(screen.getByText('cycle.history.periodDays 5')).toBeTruthy();
  });

  it('joins the period and cycle lengths once the next period exists', () => {
    renderList('logged', { lengthDays: 28 });
    expect(
      screen.getByText('cycle.history.periodDays 5 · cycle.history.cycleLength 28')
    ).toBeTruthy();
  });

  it('shows the end state instead of a length the person did not give', () => {
    renderList('estimated', { lengthDays: 28 });
    expect(screen.getByText('cycle.history.estimatedEnd')).toBeTruthy();
    expect(screen.getByText('cycle.history.cycleLength 28')).toBeTruthy();
    expect(screen.queryByText(/periodDays/)).toBeNull();
  });
});
