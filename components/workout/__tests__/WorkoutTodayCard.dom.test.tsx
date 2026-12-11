import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { WorkoutTodayCard } from '@/components/workout/WorkoutTodayCard';
import { WorkoutTodayRepository } from '@/database/repositories/WorkoutTodayRepository';
import { WorkoutService } from '@/database/services/WorkoutService';
import { SettingsService } from '@/database/services/SettingsService';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({ formatInteger: (value: number) => String(value) }),
}));
jest.mock('@/hooks/useActiveGym', () => ({ useActiveGym: () => ({ gym: null }) }));
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => {
    const { useEffect } = require('react');
    useEffect(callback, []);
  },
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn() }),
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: {
    getActiveWorkout: jest.fn(),
    getWorkoutWithDetails: jest.fn(),
  },
}));
jest.mock('@/database/repositories/WorkoutTodayRepository', () => ({
  WorkoutTodayRepository: { upcoming: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));

const mockedWorkout = WorkoutService as unknown as {
  getActiveWorkout: jest.Mock;
  getWorkoutWithDetails: jest.Mock;
};
const mockedUpcoming = WorkoutTodayRepository.upcoming as unknown as jest.Mock;
const mockedSettingsGet = SettingsService.get as unknown as jest.Mock;

const startLabel = 'freeTraining.startFreeTraining';

const plannedRow = {
  template: { id: 'tpl-1', name: 'Push Day' },
  planId: 'plan-1',
  planName: 'Main plan',
  scheduled: true,
  lastCompletedAt: null,
  completedToday: false,
};

describe('WorkoutTodayCard start empty workout button', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedWorkout.getActiveWorkout.mockResolvedValue(null);
    mockedWorkout.getWorkoutWithDetails.mockResolvedValue({ sets: [] });
    mockedSettingsGet.mockResolvedValue('suggest');
  });

  it('shows the start button on a rest day and calls onStartEmpty when pressed', async () => {
    mockedUpcoming.mockResolvedValue([]);
    const onStartEmpty = jest.fn();

    render(<WorkoutTodayCard onStartEmpty={onStartEmpty} />);

    const button = await screen.findByText(startLabel);
    fireEvent.click(button);

    expect(onStartEmpty).toHaveBeenCalledTimes(1);
  });

  it('also shows the start button next to a planned workout', async () => {
    mockedUpcoming.mockResolvedValue([plannedRow]);
    const onStartEmpty = jest.fn();

    render(<WorkoutTodayCard onStartEmpty={onStartEmpty} />);

    await waitFor(() => expect(screen.getByText('Push Day')).toBeTruthy());
    fireEvent.click(screen.getByText(startLabel));

    expect(onStartEmpty).toHaveBeenCalledTimes(1);
  });

  it('does not show the start button while a session is active', async () => {
    mockedWorkout.getActiveWorkout.mockResolvedValue({ id: 'log-1', workoutName: 'Legs' });
    mockedWorkout.getWorkoutWithDetails.mockResolvedValue({ sets: [] });
    mockedUpcoming.mockResolvedValue([plannedRow]);

    render(<WorkoutTodayCard onStartEmpty={jest.fn()} />);

    await screen.findByText('trainingFlow.resumeWorkout');
    expect(screen.queryByText(startLabel)).toBeNull();
  });

  it('does not show the start button without the onStartEmpty prop', async () => {
    mockedUpcoming.mockResolvedValue([]);

    render(<WorkoutTodayCard />);

    await screen.findByText('trainingFlow.restDay');
    expect(screen.queryByText(startLabel)).toBeNull();
  });
});
