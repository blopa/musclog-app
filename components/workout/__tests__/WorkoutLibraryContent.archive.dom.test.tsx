import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WorkoutLibraryContent } from '@/components/workout/WorkoutLibraryContent';
import type { WorkoutTemplateWithMetadata } from '@/hooks/useWorkoutTemplates';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useDisplayFont', () => ({ useDisplayFont: () => ({}) }));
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
jest.mock('@/components/theme/AnimatedContent', () => ({
  AnimatedContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/theme/ListAddButton', () => ({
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
jest.mock('@/components/theme/Button', () => {
  const { Pressable, Text } = require('react-native');
  return {
    Button: ({ label, onPress }: { label: string; onPress?: () => void }) => (
      <Pressable accessibilityRole="button" onPress={onPress}>
        <Text>{label}</Text>
      </Pressable>
    ),
  };
});
jest.mock('@/components/theme/MenuButton', () => {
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
});
