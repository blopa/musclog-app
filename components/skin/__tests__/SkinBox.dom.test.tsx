import { fireEvent, render, screen } from '@testing-library/react';
import { SkinBox, SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { Pressable, Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];

function InkProbe({ tone }: { tone: 'info' }) {
  const ink = useSkinInk(tone);

  return <Text>{ink === null ? 'no ink' : `ink:${ink}`}</Text>;
}

describe('SkinBox', () => {
  it('renders its children on the flat theme without a button role', () => {
    mockedTheme.mockReturnValue(depth);
    render(
      <SkinBox className="p-2">
        <Text>Flat child</Text>
      </SkinBox>
    );

    expect(screen.getByText('Flat child')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('SkinPressable', () => {
  it('calls onPress, onPressIn and onPressOut on the flat theme', () => {
    mockedTheme.mockReturnValue(depth);
    const onPress = jest.fn();
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    render(
      <SkinPressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut}>
        <Text>Flat press</Text>
      </SkinPressable>
    );

    fireEvent.mouseDown(screen.getByText('Flat press'));
    fireEvent.mouseUp(screen.getByText('Flat press'));
    fireEvent.click(screen.getByText('Flat press'));

    expect(onPressIn).toHaveBeenCalled();
    expect(onPressOut).toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress while disabled on the flat theme', () => {
    mockedTheme.mockReturnValue(depth);
    const onPress = jest.fn();
    render(
      <SkinPressable disabled onPress={onPress}>
        <Text>Disabled flat</Text>
      </SkinPressable>
    );

    fireEvent.click(screen.getByText('Disabled flat'));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('leaves the role to the caller on the flat theme, so buttons never nest', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(
      <SkinPressable onPress={jest.fn()}>
        <Pressable accessibilityRole="button">
          <Text>Menu</Text>
        </Pressable>
      </SkinPressable>
    );

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(container.querySelector('button button')).toBeNull();
  });
});

describe('useSkinInk', () => {
  it('returns null on the flat theme', () => {
    mockedTheme.mockReturnValue(depth);
    render(<InkProbe tone="info" />);

    expect(screen.getByText('no ink')).toBeTruthy();
  });
});
