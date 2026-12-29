import { fireEvent, render, screen } from '@testing-library/react';
import { BigNumberInput } from 'platework/src/components/BigNumberInput';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: React.ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return {
    __esModule: true,
    default: host('svg'),
    Path: host('path'),
    Rect: host('rect'),
  };
});

const useThemeMock = useTheme as jest.Mock;

function renderInput(onChange = jest.fn()) {
  return render(
    <BigNumberInput
      label="Protein"
      value="12"
      onChange={onChange}
      topRightElement={<Text>g</Text>}
    />
  );
}

describe('BigNumberInput skin', () => {
  it('keeps the flat box with no svg on the flat skin', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-depth']);
    const { container } = renderInput();

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByText('Protein')).toBeTruthy();
    expect(screen.getByDisplayValue('12')).toBeTruthy();
  });

  it('draws the plated field on the retro skin and still forwards changes', () => {
    useThemeMock.mockReturnValue(THEMES['kinetic-retro']);
    const onChange = jest.fn();
    renderInput(onChange);

    expect(screen.getByText('Protein')).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue('12'), { target: { value: '15' } });
    expect(onChange).toHaveBeenCalledWith('15');
  });
});
