import { fireEvent, render, screen } from '@testing-library/react';
import { Activity } from 'lucide-react-native';

import { StatCard } from '@/components/cards/StatCard';

const mockTheme = () => require('@/theme').THEMES['kinetic-scope'];

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => mockTheme() }));

const card = { title: 'Weight', value: '173.1', unit: 'lbs', icon: Activity, iconColor: '#000' };

describe('StatCard action', () => {
  it('shows the action and runs it when the card is pressed', () => {
    const onPress = jest.fn();
    render(<StatCard {...card} action={{ label: 'Log weight', onPress }} />);

    expect(screen.getByRole('button').textContent).toContain('173.1');
    fireEvent.click(screen.getByText('Log weight'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is not a button without an action', () => {
    render(<StatCard {...card} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
