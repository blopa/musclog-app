import { fireEvent, render, screen } from '@testing-library/react';
import { Activity } from 'lucide-react-native';
import { StatCard } from 'platework/src/components/StatCard';
import { Text } from 'react-native';

const mockTheme = { current: require('@/theme').THEMES['kinetic-scope'] };

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => mockTheme.current }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({
  useDisplayFont: () => ({ fontFamily: 'Rubik_800ExtraBold_Italic', fontStyle: 'normal' }),
}));

const mockCardWidth = { current: null as number | null };

jest.mock('platework/src/hooks/useMeasuredWidth', () => ({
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
    mockTheme.current = require('@/theme').THEMES['kinetic-scope'];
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

  it('shrinks a multi-token value using full-line width rather than only its longest word', () => {
    mockCardWidth.current = 110;
    render(<StatCard {...card} unit={undefined} value="1 h 25 m" />);

    expect(parseFloat(screen.getByText('1 h 25 m').style.fontSize)).toBeLessThan(20);
  });

  it('preserves displayFont on plated skins even when tone is omitted', () => {
    mockTheme.current = require('@/theme').THEMES['kinetic-retro'];
    render(<StatCard {...card} />);

    expect(screen.getByText('173.1').style.fontFamily).toContain('Rubik_800ExtraBold_Italic');
  });
});
