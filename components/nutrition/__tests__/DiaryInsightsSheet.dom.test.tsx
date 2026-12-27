import { act, render } from '@testing-library/react';

import { DiaryInsightsSheet } from '@/components/nutrition/DiaryInsightsSheet';
import { useCoachFeedback } from '@/hooks/useCoachFeedback';

const mockAskCoach = jest.fn();
const mockOpenCoach = jest.fn();
let mockModalProps: { subject: unknown; onSubmit: (remarks: string) => void };

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: jest.fn() },
  useTranslation: () => ({ i18n: { language: 'en-US', resolvedLanguage: 'en-US' } }),
}));
jest.mock('@/components/CoachContext', () => ({
  useCoach: () => ({ openCoach: mockOpenCoach }),
}));
jest.mock('@/hooks/useCoachFeedback', () => ({ useCoachFeedback: jest.fn() }));
jest.mock('@/components/modals/MealInsightsModal', () => ({
  MealInsightsModal: (props: typeof mockModalProps) => {
    mockModalProps = props;
    return null;
  },
}));

const onClose = jest.fn();
const date = new Date(2026, 11, 12, 15);
const lunch = { mealType: 'lunch', groupId: 'burrito', label: 'Burrito' } as const;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useCoachFeedback).mockReturnValue({ askCoach: mockAskCoach, isRequesting: false });
});

describe('DiaryInsightsSheet', () => {
  it('asks about the meal it was opened for', async () => {
    render(<DiaryInsightsSheet date={date} meal={lunch} onClose={onClose} />);

    await act(async () => mockModalProps.onSubmit('after training'));

    expect(mockModalProps.subject).toEqual({ kind: 'meal', mealType: 'lunch' });
    expect(mockAskCoach).toHaveBeenCalledWith({
      kind: 'diaryCritique',
      date: '2026-12-12',
      meal: lunch,
      userRemarks: 'after training',
    });
  });

  it('asks about the whole day without a meal', () => {
    render(<DiaryInsightsSheet date={date} onClose={onClose} />);

    expect(mockModalProps.subject).toEqual({ kind: 'day', date: 'Saturday, Dec 12' });
  });

  it('closes itself before it opens the coach', () => {
    render(<DiaryInsightsSheet date={date} onClose={onClose} />);
    const showCoach = jest.mocked(useCoachFeedback).mock.calls[0][0];

    showCoach();

    expect(onClose.mock.invocationCallOrder[0]).toBeLessThan(
      mockOpenCoach.mock.invocationCallOrder[0]
    );
  });
});
