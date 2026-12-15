/**
 * @jest-environment jsdom
 */

import { fireEvent, render, screen } from '@testing-library/react';

import PastWorkoutsHistoryModal from '@/components/modals/PastWorkoutsHistoryModal';

const mockUseWorkoutHistory = jest.fn();

jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useWorkoutHistory', () => ({
  useWorkoutHistory: (...args: unknown[]) => mockUseWorkoutHistory(...args),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
    visible ? <div>{children}</div> : null,
}));
jest.mock('@/components/modals/PastWorkoutDetailModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/modals/PastWorkoutsHistoryFilterMenu', () => ({
  PastWorkoutsHistoryFilterMenu: () => null,
}));
jest.mock('@/components/modals/CreateWorkoutModal', () => ({
  __esModule: true,
  default: ({ visible, initialTitle }: { visible: boolean; initialTitle?: string }) =>
    visible ? <div>{`create-workout:${initialTitle ?? ''}`}</div> : null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/theme/TextInput', () => ({ TextInput: () => null }));

function historyFor(searchQuery: string) {
  return {
    sections: [],
    isLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadMore: jest.fn(),
    searchQuery,
    setSearchQuery: jest.fn(),
    filters: { dateRange: 'all', workoutType: 'all', muscleGroups: [], minDuration: 0 },
    handleApplyFilters: jest.fn(),
    handleClearFilters: jest.fn(),
  };
}

describe('PastWorkoutsHistoryModal create from an empty search', () => {
  beforeEach(() => {
    mockUseWorkoutHistory.mockReset();
  });

  it('offers to create a workout named like the search and opens it prefilled', () => {
    mockUseWorkoutHistory.mockReturnValue(historyFor('Leg day'));
    render(<PastWorkoutsHistoryModal visible onClose={jest.fn()} />);

    expect(screen.getByText('pastWorkoutHistory.noWorkoutsFound')).toBeTruthy();
    fireEvent.click(screen.getByText('pastWorkoutHistory.createNamed'));

    expect(screen.getByText('create-workout:Leg day')).toBeTruthy();
  });

  it('does not offer it in the history of a single template', () => {
    mockUseWorkoutHistory.mockReturnValue(historyFor('Leg day'));
    render(<PastWorkoutsHistoryModal visible onClose={jest.fn()} templateId="template-1" />);

    expect(screen.queryByText('pastWorkoutHistory.createNamed')).toBeNull();
  });

  it('does not offer it without a search', () => {
    mockUseWorkoutHistory.mockReturnValue(historyFor(''));
    render(<PastWorkoutsHistoryModal visible onClose={jest.fn()} />);

    expect(screen.queryByText('pastWorkoutHistory.createNamed')).toBeNull();
  });

  it('does not offer it for a search of spaces only', () => {
    mockUseWorkoutHistory.mockReturnValue(historyFor('   '));
    render(<PastWorkoutsHistoryModal visible onClose={jest.fn()} />);

    expect(screen.queryByText('pastWorkoutHistory.createNamed')).toBeNull();
  });
});

function historyWithRange(dateRange: string, handleApplyFilters: jest.Mock) {
  return {
    ...historyFor(''),
    filters: { dateRange, workoutType: 'all', muscleGroups: [], minDuration: 0 },
    handleApplyFilters,
  };
}

describe('PastWorkoutsHistoryModal show all time', () => {
  beforeEach(() => {
    mockUseWorkoutHistory.mockReset();
  });

  it('widens a limited date range to all time from the empty state', () => {
    const handleApplyFilters = jest.fn();
    mockUseWorkoutHistory.mockReturnValue(historyWithRange('30', handleApplyFilters));
    render(<PastWorkoutsHistoryModal visible onClose={jest.fn()} />);

    expect(screen.getByText('pastWorkoutHistory.noWorkoutsInRange')).toBeTruthy();
    fireEvent.click(screen.getByText('common.showAllTime'));

    expect(handleApplyFilters).toHaveBeenCalledWith({ dateRange: 'all' });
  });

  it('is not offered once the range is already all time', () => {
    mockUseWorkoutHistory.mockReturnValue(historyWithRange('all', jest.fn()));
    render(<PastWorkoutsHistoryModal visible onClose={jest.fn()} />);

    expect(screen.queryByText('common.showAllTime')).toBeNull();
  });

  it('is not offered for a search that found nothing', () => {
    mockUseWorkoutHistory.mockReturnValue({
      ...historyWithRange('30', jest.fn()),
      searchQuery: 'Leg day',
    });
    render(<PastWorkoutsHistoryModal visible onClose={jest.fn()} />);

    expect(screen.getByText('pastWorkoutHistory.noWorkoutsFound')).toBeTruthy();
    expect(screen.queryByText('common.showAllTime')).toBeNull();
  });
});
