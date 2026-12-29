/** @jest-environment jsdom */
import { fireEvent, render } from '@testing-library/react';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';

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

  describe('keyboard', () => {
    const renderGroup = (value: string, onValueChange = jest.fn()) => {
      const view = render(
        <SegmentedControl
          options={[
            { label: 'Metric', value: 'metric' },
            { label: 'Imperial', value: 'imperial' },
            { label: 'Other', value: 'other' },
          ]}
          value={value}
          onValueChange={onValueChange}
        />
      );

      return { ...view, onValueChange, radios: view.getAllByRole('radio') };
    };

    it('selects and focuses the next option on ArrowRight and wraps', () => {
      const { radios, onValueChange } = renderGroup('imperial');
      radios[1].focus();
      fireEvent.keyDown(radios[1], { key: 'ArrowRight' });
      expect(onValueChange).toHaveBeenLastCalledWith('other');
      expect(document.activeElement).toBe(radios[2]);

      fireEvent.keyDown(radios[2], { key: 'ArrowDown' });
      expect(onValueChange).toHaveBeenLastCalledWith('metric');
      expect(document.activeElement).toBe(radios[0]);
    });

    it('selects and focuses the previous option on ArrowLeft and wraps', () => {
      const { radios, onValueChange } = renderGroup('metric');
      radios[0].focus();
      fireEvent.keyDown(radios[0], { key: 'ArrowLeft' });
      expect(onValueChange).toHaveBeenLastCalledWith('other');
      expect(document.activeElement).toBe(radios[2]);

      fireEvent.keyDown(radios[2], { key: 'ArrowUp' });
      expect(onValueChange).toHaveBeenLastCalledWith('imperial');
    });

    it('selects the focused option on Space', () => {
      const { radios, onValueChange } = renderGroup('metric');
      radios[1].focus();
      fireEvent.keyDown(radios[1], { key: ' ' });
      expect(onValueChange).toHaveBeenCalledWith('imperial');
    });

    it('keeps only the selected option in the tab order', () => {
      const { radios } = renderGroup('imperial');
      expect(radios.map((radio) => radio.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);
    });
  });
});
