/** @jest-environment jsdom */
import { fireEvent, render } from '@testing-library/react';

import { SegmentedControl } from '@/components/theme/SegmentedControl';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const mockedTheme = jest.mocked(useTheme);

describe('SegmentedControl radios', () => {
  beforeEach(() => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
  });

  it('reports the checked state on each radio', () => {
    const onValueChange = jest.fn();
    const { getAllByRole } = render(
      <SegmentedControl
        options={[
          { label: 'Metric', value: 'metric' },
          { label: 'Imperial', value: 'imperial' },
        ]}
        value="metric"
        onValueChange={onValueChange}
      />
    );

    const [metric, imperial] = getAllByRole('radio');
    expect(metric.getAttribute('aria-checked')).toBe('true');
    expect(imperial.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(imperial);
    expect(onValueChange).toHaveBeenCalledWith('imperial');
  });
});
