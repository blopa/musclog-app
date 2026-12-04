import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { CoachContextSheet } from '@/components/coach/CoachContextSheet';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    title,
    children,
  }: {
    visible: boolean;
    title: string;
    children: ReactNode;
  }) =>
    visible ? (
      <section>
        <h1>{title}</h1>
        {children}
      </section>
    ) : null,
}));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

describe('CoachContextSheet', () => {
  const report = {
    sources: [
      { kind: 'recentWorkouts' as const, count: 4 },
      { kind: 'foodDays' as const, from: '2026-11-28', to: '2026-12-04', days: 7 },
    ],
    onDevice: false,
  };

  it('lists one sentence per source and the cloud line', () => {
    render(<CoachContextSheet visible onClose={() => undefined} report={report} />);

    expect(screen.getByText('coach.contextInfo.title')).toBeTruthy();
    expect(screen.getByText('coach.contextInfo.sources.recentWorkouts {"count":4}')).toBeTruthy();
    expect(
      screen.getByText(
        'coach.contextInfo.sources.foodDays {"from":"Nov 28","to":"Dec 4","count":7}'
      )
    ).toBeTruthy();
    expect(screen.getByText('coach.contextInfo.cloud')).toBeTruthy();
  });

  it('shows the on-device line', () => {
    render(
      <CoachContextSheet visible onClose={() => undefined} report={{ ...report, onDevice: true }} />
    );

    expect(screen.getByText('coach.contextInfo.onDevice')).toBeTruthy();
  });

  it('renders nothing without a report', () => {
    render(<CoachContextSheet visible onClose={() => undefined} report={null} />);

    expect(screen.queryByText('coach.contextInfo.intro')).toBeNull();
  });
});
