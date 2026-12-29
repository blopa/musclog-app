import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WorkoutLibraryContent } from '@/components/workout/WorkoutLibraryContent';
import type { WorkoutTemplateWithMetadata } from '@/hooks/useWorkoutTemplates';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component: unknown) => component },
    useSharedValue: (value: unknown) => ({ value, get: () => value, set: jest.fn() }),
    useAnimatedStyle: () => ({}),
    withTiming: (value: unknown) => value,
  };
});
jest.mock('platework/src/components/GenericCard', () => ({
  GenericCard: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('platework/src/components/AnimatedContent', () => ({
  AnimatedContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('platework/src/components/ListAddButton', () => ({
  ListAddButton: () => null,
}));
jest.mock('@/components/StartWorkoutButton', () => {
  const { Pressable, Text } = require('react-native');
  return {
    StartWorkoutButton: ({ onPress }: { onPress?: () => void }) => (
      <Pressable accessibilityRole="button" onPress={onPress}>
        <Text>start</Text>
      </Pressable>
    ),
  };
});
jest.mock('platework/src/components/Button', () => {
  const { Pressable, Text } = require('react-native');
  return {
    Button: ({ label, onPress }: { label: string; onPress?: () => void }) => (
      <Pressable accessibilityRole="button" onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
jest.mock('platework/src/components/MenuButton', () => {
  const { Pressable } = require('react-native');
  return {
    MenuButton: ({
      accessibilityLabel,
      onPress,
    }: {
      accessibilityLabel?: string;
      onPress?: () => void;
    }) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
      />
    ),
  };
});
jest.mock('lucide-react-native', () => ({
  Archive: () => null,
  ArchiveRestore: () => null,
  Clock: () => null,
  Dumbbell: () => null,
  Search: () => null,
  WifiOff: () => null,
}));
jest.mock('@/utils/workoutIconUtils', () => ({
  WORKOUT_ICON_MAP: {
    dumbbell: () => null,
  },
}));

const template: WorkoutTemplateWithMetadata = {
  id: 'tpl-1',
  name: 'Push Day',
  exerciseCount: 4,
  type: 'strength',
  icon: 'dumbbell',
};

const baseProps = {
  error: null,
  isLoading: false,
  memberships: [],
  openAccordions: {},
  plans: [],
  searchQuery: '',
  templates: [template],
  onClearSearch: jest.fn(),
  onCreateWorkout: jest.fn(),
  onOpenPlanMenu: jest.fn(),
  onOpenWorkoutMenu: jest.fn(),
  onStartWorkout: jest.fn().mockResolvedValue(undefined),
  onPreviewWorkout: jest.fn(),
  onToggleAccordion: jest.fn(),
};

describe('WorkoutLibraryContent archive / unarchive actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders Unarchive (not Archive) in the archived filter tab and calls onUnarchiveWorkout', () => {
    const onArchiveWorkout = jest.fn().mockResolvedValue(undefined);
    const onUnarchiveWorkout = jest.fn().mockResolvedValue(undefined);

    render(
      <WorkoutLibraryContent
        {...baseProps}
        activeFilter="archived"
        onArchiveWorkout={onArchiveWorkout}
        onUnarchiveWorkout={onUnarchiveWorkout}
      />
    );

    expect(screen.queryByText('workouts.archive')).toBeNull();
    const unarchiveButton = screen.getByText('workouts.unarchive');
    fireEvent.click(unarchiveButton);

    expect(onUnarchiveWorkout).toHaveBeenCalledTimes(1);
    expect(onUnarchiveWorkout).toHaveBeenCalledWith('tpl-1');
    expect(onArchiveWorkout).not.toHaveBeenCalled();
  });

  it('renders Archive (not Unarchive) in the all filter tab with no plans and calls onArchiveWorkout', () => {
    const onArchiveWorkout = jest.fn().mockResolvedValue(undefined);
    const onUnarchiveWorkout = jest.fn().mockResolvedValue(undefined);

    render(
      <WorkoutLibraryContent
        {...baseProps}
        activeFilter="all"
        onArchiveWorkout={onArchiveWorkout}
        onUnarchiveWorkout={onUnarchiveWorkout}
      />
    );

    expect(screen.queryByText('workouts.unarchive')).toBeNull();
    const archiveButton = screen.getByText('workouts.archive');
    fireEvent.click(archiveButton);

    expect(onArchiveWorkout).toHaveBeenCalledTimes(1);
    expect(onArchiveWorkout).toHaveBeenCalledWith('tpl-1');
    expect(onUnarchiveWorkout).not.toHaveBeenCalled();
  });
  it('only shows an archived plan in Archived and opens its own menu', () => {
    const plan = {
      id: 'plan-archived',
      name: 'Archived home plan',
      cycleType: 'weekly' as const,
      isArchived: true,
    };
    const props = {
      ...baseProps,
      plans: [plan],
      memberships: [{ planId: plan.id, templateId: template.id, position: 0 }],
      onArchiveWorkout: jest.fn().mockResolvedValue(undefined),
      onUnarchiveWorkout: jest.fn().mockResolvedValue(undefined),
    };
    const { rerender } = render(<WorkoutLibraryContent {...props} activeFilter="all" />);

    expect(screen.queryByText(plan.name)).toBeNull();
    expect(screen.getByText(template.name)).toBeTruthy();

    rerender(<WorkoutLibraryContent {...props} activeFilter="archived" templates={[]} />);
    expect(screen.getByText(plan.name)).toBeTruthy();
    expect(screen.queryByText(template.name)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'common.a11y.moreOptions' }));
    expect(props.onOpenPlanMenu).toHaveBeenCalledWith(plan.id);
    expect(props.onOpenWorkoutMenu).not.toHaveBeenCalled();
  });
});
