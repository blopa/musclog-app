import { fireEvent, render, screen } from '@testing-library/react';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const flat = THEMES['kinetic-depth'];
const plated = THEMES['kinetic-retro'];

const variants = ['elevated', 'outline', 'gradient', 'pill'] as const;

describe.each([
  ['flat', flat, flat.colors.text.onAccent],
  ['plated', plated, plated.skin.tones.primary.ink],
])('SegmentedControl content on the %s skin', (_name, theme, selectedInk) => {
  const idleInk = theme.colors.text.secondary;

  beforeEach(() => {
    mockedTheme.mockReturnValue(theme);
  });

  it.each(variants)('renders each label once and tints icons for the %s variant', (variant) => {
    const weekIcon = jest.fn(() => <span>week-icon</span>);
    const monthIcon = jest.fn(() => <span>month-icon</span>);
    const onValueChange = jest.fn();

    render(
      <SegmentedControl
        options={[
          { label: 'Week', value: 'week', icon: weekIcon },
          { label: 'Month', value: 'month', icon: monthIcon },
          { label: 'Year', value: 'year' },
        ]}
        value="week"
        onValueChange={onValueChange}
        variant={variant}
      />
    );

    expect(screen.getAllByText('Week')).toHaveLength(1);
    expect(screen.getAllByText('Month')).toHaveLength(1);
    expect(screen.getAllByText('Year')).toHaveLength(1);

    expect(weekIcon).toHaveBeenCalledWith(true, selectedInk);
    expect(monthIcon).toHaveBeenCalledWith(false, idleInk);
    expect(monthIcon).not.toHaveBeenCalledWith(true, expect.anything());

    fireEvent.click(screen.getByRole('radio', { name: 'Month' }));
    expect(onValueChange).toHaveBeenCalledWith('month');
  });
});
