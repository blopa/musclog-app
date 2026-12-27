import { fireEvent, render, screen } from '@testing-library/react';
import { Activity } from 'lucide-react-native';
import { Text } from 'react-native';

import { StatCard } from '@/components/cards/StatCard';

const mockTheme = () => require('@/theme').THEMES['kinetic-scope'];

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => mockTheme() }));

const mockCardWidth = { current: null as number | null };

jest.mock('@/hooks/useMeasuredWidth', () => ({
  useMeasuredWidth: () => ({ width: mockCardWidth.current, fontScale: 1, onLayout: jest.fn() }),
}));

const card = { title: 'Weight', value: '173.1', unit: 'lbs', icon: Activity, iconColor: '#000' };

describe('StatCard action', () => {
  it('names the action on the card and runs it when pressed', () => {
    const onPress = jest.fn();
    render(<StatCard {...card} action={{ label: 'Log weight', onPress }} />);

    const button = screen.getByRole('button', { name: 'Weight: 173.1 lbs. Log weight' });
    expect(button.textContent).toContain('173.1');
    fireEvent.click(button);

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is not a button without an action', () => {
    render(<StatCard {...card} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});

function CornerIcon() {
  return <Text>corner icon</Text>;
}

describe('StatCard title', () => {
  afterEach(() => {
    mockCardWidth.current = null;
  });

  it('keeps the icon while the title fits beside it', () => {
    mockCardWidth.current = 110;
    render(<StatCard {...card} icon={CornerIcon} title="Age" />);

    expect(screen.queryByText('corner icon')).not.toBeNull();
  });

  it('gives the icon room to a title that needs it', () => {
    mockCardWidth.current = 110;
    render(<StatCard {...card} icon={CornerIcon} title="Vetpercentage" />);

    expect(screen.queryByText('corner icon')).toBeNull();
    expect(screen.getByText('Vetpercentage')).toBeTruthy();
  });
});
