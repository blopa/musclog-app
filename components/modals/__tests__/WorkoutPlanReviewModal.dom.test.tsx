import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WorkoutPlanReviewModal } from '@/components/modals/WorkoutPlanReviewModal';
import type { GenerateWorkoutPlanResponse } from '@/utils/coachAI';

const mockPrepare = jest.fn();
const mockHandleError = jest.fn();

jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>Discard changes</button> : null,
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/components/workout/WorkoutPlanDraftReview', () => ({
  WorkoutPlanDraftReview: ({
    plan,
    onChange,
  }: {
    plan: { planName: string; templates: { name?: string }[] };
    onChange: (value: { planName: string; templates: { name?: string }[] }) => void;
  }) => (
    <div>
      <h3>{plan.planName}</h3>
      <button onClick={() => onChange({ ...plan, templates: [] })}>Remove all</button>
      <button onClick={() => onChange({ ...plan, templates: [{ name: 'Rebuilt' }] })}>
        Rebuild
      </button>
    </div>
  ),
}));
jest.mock('platework/src/components/FieldError', () => ({
  FieldError: ({ message }: { message: string }) => <p>{message}</p>,
}));
jest.mock('platework/src/components/FormFooter', () => ({
  FormFooter: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button onClick={onPress} disabled={disabled}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
    onClose,
  }: {
    children: ReactNode;
    footer: ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <button onClick={onClose}>Close</button>
      {children}
      {footer}
    </div>
  ),
}));

const SAVE = 'workouts.aiGeneration.saveButton';
const draft = { planTitle: 'Push' } as GenerateWorkoutPlanResponse;
const plan = { planName: 'Push', description: '', templates: [{}] };

const renderReview = (onSave = jest.fn(async () => undefined)) => {
  const onClose = jest.fn();
  render(
    <WorkoutPlanReviewModal
      source={draft}
      prepare={mockPrepare}
      onClose={onClose}
      onSave={onSave}
    />
  );

  return { onClose, onSave };
};

describe('WorkoutPlanReviewModal', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows the plan and saves it only on tap', async () => {
    mockPrepare.mockResolvedValue(plan);
    const { onClose, onSave } = renderReview();

    expect(await screen.findByText('Push')).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText(SAVE));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSave).toHaveBeenCalledWith(plan);
  });

  it('says so and offers no save when none of the exercises can be used any more', async () => {
    mockPrepare.mockResolvedValue({ ...plan, templates: [] });
    renderReview();

    expect(await screen.findByText('coach.plan.openFailed')).toBeTruthy();
    expect(screen.queryByText(SAVE)).toBeNull();
    expect(screen.queryByText('Push')).toBeNull();
  });

  it('disables save when emptied and saves the rebuilt plan', async () => {
    mockPrepare.mockResolvedValue(plan);
    const { onClose, onSave } = renderReview();
    const save = (await screen.findByText(SAVE)) as HTMLButtonElement;

    fireEvent.click(screen.getByText('Remove all'));
    expect(save.disabled).toBe(true);
    fireEvent.click(save);
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Rebuild'));
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSave).toHaveBeenCalledWith({ ...plan, templates: [{ name: 'Rebuilt' }] });
  });

  it('stays open when saving fails', async () => {
    mockPrepare.mockResolvedValue(plan);
    const { onClose } = renderReview(jest.fn(async () => Promise.reject(new Error('full'))));

    fireEvent.click(await screen.findByText(SAVE));
    await waitFor(() => expect(mockHandleError).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks before closing an edited plan, and only then', async () => {
    mockPrepare.mockResolvedValue(plan);
    const { onClose } = renderReview();
    await screen.findByText(SAVE);

    fireEvent.click(screen.getByText('Rebuild'));
    fireEvent.click(screen.getByText('Close'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Discard changes'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
