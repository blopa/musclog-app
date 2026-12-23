import { fireEvent, render, screen } from '@testing-library/react';

import { FilterTabs } from '@/components/FilterTabs';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native-gesture-handler', () => {
  const { ScrollView } = jest.requireActual('react-native');
  return { ScrollView };
});

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];
const tabs = [
  { id: 'all', label: 'All' },
  { id: 'push', label: 'Push' },
];

describe('FilterTabs skin', () => {
  it('renders plain tabs with no svg on the flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(
      <FilterTabs tabs={tabs} activeTab="all" onTabChange={jest.fn()} />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByText('All')).toBeTruthy();
    expect(screen.getByText('Push')).toBeTruthy();
  });

  it('plates the active tab on the memphis skin and keeps tab presses', () => {
    mockedTheme.mockReturnValue(retro);
    const onTabChange = jest.fn();
    render(<FilterTabs tabs={tabs} activeTab="all" onTabChange={onTabChange} />);

    const active = screen.getByText('All').closest('div');
    expect(active).not.toBeNull();
    fireEvent.click(screen.getByText('Push'));
    expect(onTabChange).toHaveBeenCalledWith('push');
  });

  it('can outline inactive tabs on the memphis skin and keeps tab presses', () => {
    mockedTheme.mockReturnValue(retro);
    const onTabChange = jest.fn();
    const { container } = render(
      <FilterTabs tabs={tabs} activeTab="all" onTabChange={onTabChange} platedInactiveOutline />
    );

    expect(container.querySelectorAll('[data-testid="filter-tab-All-surface"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-testid="filter-tab-Push-surface"]')).toHaveLength(1);
    fireEvent.click(screen.getByText('Push'));
    expect(onTabChange).toHaveBeenCalledWith('push');
  });
});
