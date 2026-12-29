import { fireEvent, render } from '@testing-library/react';
import { PickerButton } from 'platework/src/components/PickerButton';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('platework/src/utils/decorativeSvgProps', () => ({
  DECORATIVE_SVG_PROPS: { 'aria-hidden': true },
}));
jest.mock('react-native-svg', () => {
  const host =
    (tag: string) =>
    ({ children, ...props }: { children?: React.ReactNode } & Record<string, unknown>) =>
      require('react').createElement(tag, props, children);

  return { __esModule: true, default: host('svg'), Path: host('path') };
});

const mockedTheme = jest.mocked(useTheme);
const icon = <Text>icon</Text>;

function chevronFace(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>('[aria-hidden="true"] div')).find(
    (node) => node.style.width === '16px' && node.style.height === '16px'
  );
}

describe('PickerButton on the flat skin', () => {
  it('draws no plate and keeps label and press', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const onPress = jest.fn();
    const { container, getByText } = render(
      <PickerButton label="Kilograms" icon={icon} onPress={onPress} />
    );

    expect(container.querySelector('svg')).toBeNull();
    expect(chevronFace(container)).toBeUndefined();
    fireEvent.click(getByText('Kilograms'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('PickerButton on the memphis skin', () => {
  it('draws the field as a plated face and keeps label and press', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-retro']);
    const onPress = jest.fn();
    const { container, getByText } = render(
      <PickerButton label="Kilograms" icon={icon} onPress={onPress} />
    );

    expect(container.innerHTML).toContain(`${THEMES['kinetic-retro'].skin.outline.regular}px`);
    expect(chevronFace(container)).toBeDefined();
    fireEvent.click(getByText('Kilograms'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
