/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';

import { WeeklyReviewWelcome } from '@/components/weeklyReview/WeeklyReviewWelcome';

type MockSheetProps = { children: ReactNode };

function mockRenderSheet({ children }: MockSheetProps) {
  return createElement('div', null, children);
}

function mockRenderSticker({ children }: { children: (ink: string) => ReactNode }) {
  return createElement('span', null, children('#000'));
}

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: (props: MockSheetProps) => mockRenderSheet(props),
}));
jest.mock('@/components/LoggyPose', () => ({
  LoggyPose: () => null,
  useLoggyVisible: () => false,
}));
jest.mock('platework/src/skin/Sticker', () => ({
  Sticker: (props: { children: (ink: string) => ReactNode }) => mockRenderSticker(props),
}));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));

function renderWelcome(showTraining: boolean, showNutrition: boolean) {
  return render(
    createElement(WeeklyReviewWelcome, {
      weekdayLabel: 'Monday',
      showTraining,
      showNutrition,
      onClose: jest.fn(),
    })
  );
}

describe('WeeklyReviewWelcome', () => {
  it('describes training, nutrition and control for a profile that tracks both', () => {
    renderWelcome(true, true);

    expect(screen.getByText('weeklyReview.welcome.training')).toBeTruthy();
    expect(screen.getByText('weeklyReview.welcome.nutrition')).toBeTruthy();
    expect(screen.getByText('weeklyReview.welcome.control')).toBeTruthy();
  });

  it('leaves the nutrition line out for a workouts-only profile', () => {
    renderWelcome(true, false);

    expect(screen.getByText('weeklyReview.welcome.training')).toBeTruthy();
    expect(screen.queryByText('weeklyReview.welcome.nutrition')).toBeNull();
    expect(screen.getByText('weeklyReview.welcome.control')).toBeTruthy();
  });

  it('leaves the training line out for a nutrition-only profile', () => {
    renderWelcome(false, true);

    expect(screen.queryByText('weeklyReview.welcome.training')).toBeNull();
    expect(screen.getByText('weeklyReview.welcome.nutrition')).toBeTruthy();
  });
});
