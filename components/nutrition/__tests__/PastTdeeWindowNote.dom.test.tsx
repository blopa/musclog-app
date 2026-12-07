import { render, screen } from '@testing-library/react';

import { PastTdeeWindowNote } from '@/components/nutrition/PastTdeeWindowNote';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, values: { start: string; end: string }) =>
      `Based on ${values.start} to ${values.end}`,
  }),
}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').de,
}));

describe('PastTdeeWindowNote', () => {
  it('writes both window dates day-first in German', () => {
    render(
      <PastTdeeWindowNote
        startMs={new Date(2026, 2, 1).getTime()}
        endMs={new Date(2026, 2, 31).getTime()}
      />
    );

    expect(screen.getByText('Based on 1. März 2026 to 31. März 2026')).toBeTruthy();
  });
});
