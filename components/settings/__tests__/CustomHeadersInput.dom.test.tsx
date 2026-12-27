import { fireEvent, render, screen } from '@testing-library/react';

import { CustomHeadersInput } from '@/components/settings/CustomHeadersInput';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));

describe('CustomHeadersInput', () => {
  it('appends an empty header when add is pressed', () => {
    const onChange = jest.fn();
    render(<CustomHeadersInput headers={[{ name: 'A', value: '1' }]} onChange={onChange} />);

    fireEvent.click(screen.getByText('Add header'));

    expect(onChange).toHaveBeenCalledWith([
      { name: 'A', value: '1' },
      { name: '', value: '' },
    ]);
  });

  it('replaces only the edited name', () => {
    const onChange = jest.fn();
    render(
      <CustomHeadersInput
        headers={[
          { name: 'A', value: '1' },
          { name: 'B', value: '2' },
        ]}
        onChange={onChange}
      />
    );

    fireEvent.change(screen.getAllByPlaceholderText('CF-Access-Client-Id')[1], {
      target: { value: 'C' },
    });

    expect(onChange).toHaveBeenCalledWith([
      { name: 'A', value: '1' },
      { name: 'C', value: '2' },
    ]);
  });

  it('removes the header whose remove button is pressed', () => {
    const onChange = jest.fn();
    render(
      <CustomHeadersInput
        headers={[
          { name: 'A', value: '1' },
          { name: 'B', value: '2' },
        ]}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getAllByLabelText('Remove header')[0]);

    expect(onChange).toHaveBeenCalledWith([{ name: 'B', value: '2' }]);
  });
});
