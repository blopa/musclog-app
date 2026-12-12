import { fireEvent, render, screen } from '@testing-library/react';

import { BarcodeTextSearchSheet } from '@/components/modals/BarcodeTextSearchSheet';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({ children }: { children?: React.ReactNode }) =>
    require('react').createElement(require('react').Fragment, null, children),
}));

jest.mock('lucide-react-native', () => ({ ScanBarcode: () => null, Search: () => null }));

const useThemeMock = useTheme as jest.Mock;

describe('BarcodeTextSearchSheet skin', () => {
  it('renders the numeric field without a plate on the flat skin', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    const { container } = render(
      <BarcodeTextSearchSheet
        visible
        value="123"
        onChangeText={jest.fn()}
        onClose={jest.fn()}
        onSubmit={jest.fn()}
      />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByDisplayValue('123')).toBeTruthy();
  });

  it('keeps digits only and submits on the retro skin', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-retro']);
    const onChangeText = jest.fn();
    const onSubmit = jest.fn();
    render(
      <BarcodeTextSearchSheet
        visible
        value="123"
        onChangeText={onChangeText}
        onClose={jest.fn()}
        onSubmit={onSubmit}
      />
    );

    fireEvent.change(screen.getByDisplayValue('123'), { target: { value: '45a6' } });
    expect(onChangeText).toHaveBeenCalledWith('456');
    fireEvent.keyDown(screen.getByDisplayValue('123'), { key: 'Enter', code: 'Enter' });
    expect(onSubmit).toHaveBeenCalled();
  });
});
