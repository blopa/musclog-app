import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { CustomHeadersInput } from '@/components/settings/CustomHeadersInput';
import type { CustomHeader } from '@/utils/customHeaders';

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));

function ControlledCustomHeaders({ initialHeaders }: { initialHeaders: CustomHeader[] }) {
  const [headers, setHeaders] = useState(initialHeaders);
  return <CustomHeadersInput headers={headers} onChange={setHeaders} />;
}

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

  it('keeps row 1 SecretInput masked when an unmasked row 0 is deleted', () => {
    render(
      <ControlledCustomHeaders
        initialHeaders={[
          { name: 'X-First', value: 'secret-one' },
          { name: 'X-Second', value: 'secret-two' },
        ]}
      />
    );

    const firstInput = screen.getByDisplayValue('secret-one') as HTMLInputElement;
    const secondInput = screen.getByDisplayValue('secret-two') as HTMLInputElement;
    expect(firstInput.type).toBe('password');
    expect(secondInput.type).toBe('password');

    // Unmask row 0 only
    fireEvent.click(screen.getAllByLabelText('Show value')[0]);
    expect((screen.getByDisplayValue('secret-one') as HTMLInputElement).type).toBe('text');
    expect((screen.getByDisplayValue('secret-two') as HTMLInputElement).type).toBe('password');

    // Delete unmasked row 0; former row 1 must stay masked
    fireEvent.click(screen.getAllByLabelText('Remove header')[0]);

    expect(screen.queryByDisplayValue('secret-one')).toBeNull();
    const remainingInput = screen.getByDisplayValue('secret-two') as HTMLInputElement;
    expect(remainingInput.type).toBe('password');
    expect(screen.getByLabelText('Show value')).toBeTruthy();
    expect(screen.queryByLabelText('Hide value')).toBeNull();
  });
});
