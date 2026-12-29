import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import {
  type CoachMessageActions,
  CoachMessageBubble,
  CoachMessageCustomView,
} from '@/components/coach/CoachMessageBubble';
import { CoachPlanReviewHost } from '@/components/coach/CoachPlanReviewHost';
import type { ExtendedIMessage } from '@/hooks/useChatMessages';
import { darkTheme } from '@/theme';

jest.mock('lucide-react-native', () => ({
  Images: () => null,
  Info: () => null,
}));
jest.mock('@/components/cards/ChatMealCard', () => ({
  ChatMealCard: ({ onViewDetails }: { onViewDetails: (index: number) => void }) => (
    <button onClick={() => onViewDetails(0)}>View meal</button>
  ),
}));
jest.mock('@/components/cards/ChatWorkoutCard', () => ({
  ChatWorkoutCard: ({ title }: { title: string }) => <div>{title}</div>,
}));
jest.mock('@/components/cards/ChatWorkoutCompletedCard', () => ({
  ChatWorkoutCompletedCard: ({
    workoutName,
    onViewDetails,
    onViewMuscles,
  }: {
    workoutName: string;
    onViewDetails?: () => void;
    onViewMuscles?: () => void;
  }) => (
    <div>
      <span>{workoutName}</span>
      <button onClick={onViewDetails}>Workout details</button>
      <button onClick={onViewMuscles}>Workout muscles</button>
    </div>
  ),
}));
jest.mock('@/components/chat/ChatMealPlanCarousel', () => ({
  ChatMealPlanCarousel: ({ onSeeAll }: { onSeeAll?: () => void }) => (
    <button onClick={onSeeAll}>See all meals</button>
  ),
}));
jest.mock('@/components/chat/ChatPlanStatus', () => ({
  ChatPlanStatus: ({ kind, onReview }: { kind: string; onReview: () => void }) => (
    <button onClick={onReview}>{`Review ${kind}`}</button>
  ),
}));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SkinPressable: ({ children, onPress }: { children: ReactNode; onPress?: () => void }) => (
    <button onClick={onPress}>{children}</button>
  ),
}));
jest.mock('@/components/ZoomableThumbnail', () => ({
  ZoomableThumbnail: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/WorkoutPlanReviewModal', () => ({
  WorkoutPlanReviewModal: ({
    onClose,
    onSave,
  }: {
    onClose: () => void;
    onSave: (plan: any) => Promise<void>;
  }) => (
    <div>
      <span>WorkoutPlanReviewModal</span>
      <button onClick={() => void onSave({ planName: 'Saved W', description: '', templates: [] })}>
        Save workout plan
      </button>
      <button onClick={onClose}>Close workout review</button>
    </div>
  ),
}));
jest.mock('@/components/modals/MealPlanReviewModal', () => ({
  MealPlanReviewModal: ({
    onClose,
    onSave,
  }: {
    onClose: () => void;
    onSave: (plan: any) => Promise<void>;
  }) => (
    <div>
      <span>MealPlanReviewModal</span>
      <button onClick={() => void onSave({ title: 'Saved M', days: [] })}>Save meal plan</button>
      <button onClick={onClose}>Close meal review</button>
    </div>
  ),
}));
jest.mock('@/utils/workoutAI', () => ({
  prepareWorkoutPlan: jest.fn(),
}));

describe('CoachMessageBubble and CoachMessageCustomView', () => {
  it('routes bubble and custom view callbacks through the shared actions object', () => {
    const actions: CoachMessageActions = {
      onViewWorkoutDetails: jest.fn(),
      onViewMuscles: jest.fn(),
      onReviewPlan: jest.fn(),
      onGoToSettings: jest.fn(),
      onShowContext: jest.fn(),
    };
    const message: ExtendedIMessage = {
      _id: 'msg-1',
      text: 'Here is your plan',
      createdAt: new Date('2026-01-01T10:00:00Z'),
      user: { _id: 2 },
      showSettingsButton: true,
      contextReport: { sources: [], onDevice: false },
      workoutCompleted: {
        workoutLogId: 'log-1',
        workoutName: 'Push Day',
        duration: '45m',
        totalVolume: '2000 kg',
        exerciseCount: 4,
        setsCount: 12,
        personalRecords: 1,
      },
    };

    render(
      <CoachMessageBubble
        bubbleProps={{ currentMessage: message, user: { _id: 1 }, position: 'left' } as any}
        theme={darkTheme}
        locale="en-US"
        coachName="Coach"
        actions={actions}
        goToSettingsLabel="Go to settings"
        contextLabel="Context info"
      />
    );

    fireEvent.click(screen.getByText('Go to settings'));
    fireEvent.click(screen.getByText('Workout details'));
    fireEvent.click(screen.getByText('Workout muscles'));
    fireEvent.click(screen.getByLabelText('Context info'));

    expect(actions.onGoToSettings).toHaveBeenCalledTimes(1);
    expect(actions.onViewWorkoutDetails).toHaveBeenCalledWith('log-1');
    expect(actions.onViewMuscles).toHaveBeenCalledWith('log-1', 'Push Day');
    expect(actions.onShowContext).toHaveBeenCalledWith(message.contextReport);
  });

  it('routes meal plan review and see-all actions from CoachMessageCustomView', () => {
    const actions: CoachMessageActions = {
      onReviewPlan: jest.fn(),
      onSeeAllMeals: jest.fn(),
    };
    const message: ExtendedIMessage = {
      _id: 'msg-2',
      text: '',
      createdAt: new Date(),
      user: { _id: 2 },
      mealPlan: {
        meals: [{ name: 'Oats' } as any],
      },
    };

    render(
      <CoachMessageCustomView
        bubbleProps={{ currentMessage: message, user: { _id: 1 }, position: 'left' } as any}
        actions={actions}
      />
    );

    fireEvent.click(screen.getByText('See all meals'));
    fireEvent.click(screen.getByText('Review mealPlan'));

    expect(actions.onSeeAllMeals).toHaveBeenCalledTimes(1);
    expect(actions.onReviewPlan).toHaveBeenCalledWith(message);
  });
});

describe('CoachPlanReviewHost', () => {
  it('renders nothing when planUnderReview is null', () => {
    render(
      <CoachPlanReviewHost
        planUnderReview={null}
        onClose={jest.fn()}
        onSaveWorkoutPlan={jest.fn()}
        onSaveMealPlan={jest.fn()}
      />
    );

    expect(screen.queryByText('WorkoutPlanReviewModal')).toBeNull();
    expect(screen.queryByText('MealPlanReviewModal')).toBeNull();
  });

  it('hosts WorkoutPlanReviewModal and forwards save with message id', () => {
    const onSaveWorkoutPlan = jest.fn().mockResolvedValue(undefined);
    const onSaveMealPlan = jest.fn().mockResolvedValue(undefined);
    const onClose = jest.fn();
    const message: ExtendedIMessage = {
      _id: 42,
      text: '',
      createdAt: new Date(),
      user: { _id: 2 },
      workoutPlan: { draft: { planTitle: 'PPL', description: '', workoutPlan: [] } as any },
    };

    render(
      <CoachPlanReviewHost
        planUnderReview={message}
        onClose={onClose}
        onSaveWorkoutPlan={onSaveWorkoutPlan}
        onSaveMealPlan={onSaveMealPlan}
      />
    );

    fireEvent.click(screen.getByText('Save workout plan'));
    fireEvent.click(screen.getByText('Close workout review'));

    expect(onSaveWorkoutPlan).toHaveBeenCalledWith('42', {
      planName: 'Saved W',
      description: '',
      templates: [],
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('hosts MealPlanReviewModal and forwards save with message id', () => {
    const onSaveWorkoutPlan = jest.fn().mockResolvedValue(undefined);
    const onSaveMealPlan = jest.fn().mockResolvedValue(undefined);
    const message: ExtendedIMessage = {
      _id: 'meal-msg-9',
      text: '',
      createdAt: new Date(),
      user: { _id: 2 },
      mealPlan: { draft: { title: 'Cut', days: [] } as any },
    };

    render(
      <CoachPlanReviewHost
        planUnderReview={message}
        onClose={jest.fn()}
        onSaveWorkoutPlan={onSaveWorkoutPlan}
        onSaveMealPlan={onSaveMealPlan}
      />
    );

    fireEvent.click(screen.getByText('Save meal plan'));

    expect(onSaveMealPlan).toHaveBeenCalledWith('meal-msg-9', { title: 'Saved M', days: [] });
  });
});
