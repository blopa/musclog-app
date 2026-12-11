import { act, fireEvent, render, screen } from '@testing-library/react';

import { CreateEditPlanModal } from '@/components/modals/CreateEditPlanModal';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database/services/WorkoutPlanService', () => ({
  WorkoutPlanService: {
    createPlan: jest.fn(),
    savePlan: jest.fn(),
    getPlanSnapshot: jest.fn(),
  },
}));
jest.mock('@/hooks/useWorkoutTemplates', () => ({
  useWorkoutTemplates: () => ({ templates: [] }),
}));
jest.mock('@/components/theme/OptionsMultiSelector/OptionsMultiSelector', () => ({
  OptionsMultiSelector: () => null,
}));
jest.mock('@/components/theme/WeekdayPicker', () => ({ WeekdayPicker: () => null }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
  }: {
    children?: React.ReactNode;
    footer?: React.ReactNode;
  }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

const createPlan = WorkoutPlanService.createPlan as jest.Mock;
const nameRequired = 'workouts.plans.validation.nameRequired';

describe('CreateEditPlanModal validation', () => {
  beforeEach(() => {
    createPlan.mockReset();
  });

  it('shows the name error under the field and does not save an empty name', async () => {
    render(<CreateEditPlanModal visible onClose={jest.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByText('workouts.plans.savePlan'));
    });

    expect(screen.getByText(nameRequired)).toBeTruthy();
    expect(createPlan).not.toHaveBeenCalled();
  });

  it('clears the name error when the user types a name', async () => {
    render(<CreateEditPlanModal visible onClose={jest.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByText('workouts.plans.savePlan'));
    });
    fireEvent.change(screen.getByLabelText('workouts.plans.nameLabel'), {
      target: { value: 'Push' },
    });

    expect(screen.queryByText(nameRequired)).toBeNull();
  });
});
