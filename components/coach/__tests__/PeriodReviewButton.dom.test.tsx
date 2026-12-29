import { render } from '@testing-library/react';

import { PeriodReviewButton } from '@/components/coach/PeriodReviewButton';
import { useSettings } from '@/hooks/useSettings';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useSettings', () => ({ useSettings: jest.fn() }));
jest.mock('@/components/CoachContext', () => ({ useCoach: () => ({ openCoach: jest.fn() }) }));
jest.mock('@/hooks/useCoachFeedback', () => ({
  useCoachFeedback: () => ({ askCoach: jest.fn(), isRequesting: false }),
}));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('lucide-react-native', () => ({ Sparkles: () => null }));

const renderButton = (isAiConfigured: boolean) => {
  jest.mocked(useSettings).mockReturnValue({ isAiConfigured } as ReturnType<typeof useSettings>);

  return render(
    <PeriodReviewButton
      startDate="2026-12-01"
      endDate="2026-12-07"
      areas={{ training: true, nutrition: true }}
      style={{ marginBottom: 16 }}
    />
  ).container;
};

describe('PeriodReviewButton spacing', () => {
  it('keeps its margin with the button', () => {
    expect((renderButton(true).firstChild as HTMLElement).style.marginBottom).toBe('16px');
  });

  it('leaves no gap behind when AI is not set up', () => {
    expect(renderButton(false).innerHTML).toBe('');
  });
});
