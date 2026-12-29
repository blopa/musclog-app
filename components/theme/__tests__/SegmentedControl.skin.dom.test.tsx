import { fireEvent, render, screen } from '@testing-library/react';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

const mockRecorded = {
  pressables: [] as Record<string, unknown>[],
  views: [] as Record<string, unknown>[],
  texts: [] as Record<string, unknown>[],
};

jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement: mockCreateElement, forwardRef: mockForwardRef } = require('react');
  const wrap = (Component: unknown, key: 'pressables' | 'views' | 'texts') =>
    mockForwardRef((props: Record<string, unknown>, ref: unknown) => {
      mockRecorded[key].push(props);

      return mockCreateElement(Component as 'div', { ...props, ref });
    });

  return {
    ...actual,
    Pressable: wrap(actual.Pressable, 'pressables'),
    Text: wrap(actual.Text, 'texts'),
    View: wrap(actual.View, 'views'),
  };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];
const options = [
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
];

describe('SegmentedControl skin', () => {
  beforeEach(() => {
    mockRecorded.pressables.length = 0;
    mockRecorded.views.length = 0;
    mockRecorded.texts.length = 0;
  });

  it('renders no plate on the flat skin', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(
      <SegmentedControl options={options} value="week" onValueChange={jest.fn()} />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Week' })).toBeTruthy();
  });

  it('plates the selected segment on the memphis skin and keeps selection and presses', () => {
    mockedTheme.mockReturnValue(retro);
    const onValueChange = jest.fn();
    render(<SegmentedControl options={options} value="week" onValueChange={onValueChange} />);

    expect(screen.getByRole('radio', { name: 'Week' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Month' }));
    expect(onValueChange).toHaveBeenCalledWith('month');
  });

  it('renders the live badge on flat variant="pill"', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <SegmentedControl
        variant="pill"
        options={[
          { label: 'Week', value: 'week', badge: 4 },
          { label: 'Month', value: 'month', badge: 12 },
        ]}
        value="week"
        onValueChange={jest.fn()}
      />
    );

    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('9+')).toBeTruthy();
  });

  it('keeps the badge outside overflow-hidden on flat non-pill variants so it is not clipped', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <SegmentedControl
        variant="elevated"
        options={[
          { label: 'Week', value: 'week', badge: 3 },
          { label: 'Month', value: 'month' },
        ]}
        value="week"
        onValueChange={jest.fn()}
      />
    );

    const badgeText = screen.getByText('3');
    const radio = screen.getByRole('radio', { name: 'Week' });
    const radioProps = mockRecorded.pressables.find((p) => p.accessibilityLabel === 'Week');
    expect(String(radioProps?.className)).not.toContain('overflow-hidden');
    expect(mockRecorded.views.some((v) => String(v.className).includes('overflow-hidden'))).toBe(
      true
    );
    expect(badgeText.parentElement?.parentElement).toBe(radio);
  });

  it('preserves text-xs on variant="gradient" for plated skins too', () => {
    mockedTheme.mockReturnValue(retro);
    render(
      <SegmentedControl
        variant="gradient"
        options={options}
        value="week"
        onValueChange={jest.fn()}
      />
    );

    const weekText = mockRecorded.texts.find((t) => t.children === 'Week');
    const monthText = mockRecorded.texts.find((t) => t.children === 'Month');
    expect(String(weekText?.className)).toContain('text-xs');
    expect(String(monthText?.className)).toContain('text-xs');
  });

  it('attaches onLayout only for fullWidth pill controls', () => {
    mockedTheme.mockReturnValue(depth);
    const { rerender } = render(
      <SegmentedControl
        variant="elevated"
        fullWidth
        options={options}
        value="week"
        onValueChange={jest.fn()}
      />
    );
    expect(
      mockRecorded.views.filter((v) => v.accessibilityRole === 'radiogroup').pop()?.onLayout
    ).toBeUndefined();

    rerender(
      <SegmentedControl variant="pill" options={options} value="week" onValueChange={jest.fn()} />
    );
    expect(
      mockRecorded.views.filter((v) => v.accessibilityRole === 'radiogroup').pop()?.onLayout
    ).toBeUndefined();

    rerender(
      <SegmentedControl
        variant="pill"
        fullWidth
        options={options}
        value="week"
        onValueChange={jest.fn()}
      />
    );
    expect(
      mockRecorded.views.filter((v) => v.accessibilityRole === 'radiogroup').pop()?.onLayout
    ).toBeDefined();
  });
});
