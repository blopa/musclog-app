import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';

import { WorkoutPlanSection } from '@/components/workout/WorkoutPlanSection';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import type { PlanSection } from '@/utils/workoutPlanGrouping';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ locale: 'en-US', formatInteger: String }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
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
  ChevronDown: () => null,
  Clock: () => null,
  Dumbbell: () => null,
}));
jest.mock('@/utils/workoutIconUtils', () => ({
  WORKOUT_ICON_MAP: {
    dumbbell: () => null,
  },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: ReactNode }) =>
      require('react').createElement(tag, props, children);
  return {
    __esModule: true,
    default: host('svg'),
    Circle: host('circle'),
    G: host('g'),
    Path: host('path'),
    Polygon: host('polygon'),
    Rect: host('rect'),
  };
});

const section: PlanSection = {
  plan: {
    id: 'plan-1',
    name: 'Upper / Lower',
    cycleType: 'weekly',
  },
  workouts: [
    {
      template: {
        id: 'tpl-1',
        name: 'Upper A',
        exerciseCount: 5,
        icon: 'dumbbell',
      },
      membership: {
        planId: 'plan-1',
        templateId: 'tpl-1',
        weekDays: [0, 3],
        position: 0,
      },
    },
  ],
};

describe('WorkoutPlanSection skin', () => {
  it.each(['kinetic-depth', 'kinetic-retro'] as const)('renders the plan section on %s', (name) => {
    const theme = THEMES[name];
    jest.mocked(useTheme).mockReturnValue(theme);

    const { container } = render(
      <WorkoutPlanSection
        section={section}
        isOpen
        onToggle={jest.fn()}
        onPlanMenu={jest.fn()}
        onStartWorkout={jest.fn().mockResolvedValue(undefined)}
        onPreviewWorkout={jest.fn()}
        onWorkoutMenu={jest.fn()}
      />
    );

    expect(screen.getByText('Upper / Lower')).toBeTruthy();
    expect(screen.getByText('Upper A')).toBeTruthy();
    expect(screen.getByText('Monday, Thursday')).toBeTruthy();

    if (name === 'kinetic-retro') {
      expect(container.innerHTML).toContain(`${theme.skin.outline.regular}px`);
    } else {
      expect(container.querySelector('svg')).toBeNull();
    }
  });
});
