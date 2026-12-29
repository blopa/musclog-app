import { fireEvent, render, screen } from '@testing-library/react';
import { SkinBox, SkinPressable, useSkinInk } from 'platework/src/skin/SkinBox';
import { Pressable, Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));

const mockedTheme = jest.mocked(useTheme);
const retro = THEMES['kinetic-retro'];
const depth = THEMES['kinetic-depth'];

function InkProbe({ tone }: { tone: 'neutral' | 'info' }) {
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

  it('renders its children on the retro theme', () => {
    mockedTheme.mockReturnValue(retro);
    render(
      <SkinBox tone="info" className="p-2">
        <Text>Retro child</Text>
      </SkinBox>
    );

    expect(screen.getByText('Retro child')).toBeTruthy();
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

  it('calls onPress, onPressIn and onPressOut on the retro theme', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    render(
      <SkinPressable onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut}>
        <Text>Retro press</Text>
      </SkinPressable>
    );

    fireEvent.mouseDown(screen.getByText('Retro press'));
    fireEvent.mouseUp(screen.getByText('Retro press'));
    fireEvent.click(screen.getByText('Retro press'));

    expect(onPressIn).toHaveBeenCalled();
    expect(onPressOut).toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress while disabled on the retro theme', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    render(
      <SkinPressable disabled onPress={onPress}>
        <Text>Disabled retro</Text>
      </SkinPressable>
    );

    fireEvent.click(screen.getByText('Disabled retro'));

    expect(onPress).not.toHaveBeenCalled();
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

  it.each([
    ['flat', depth],
    ['retro', retro],
  ])('leaves the role to the caller on the %s theme, so buttons never nest', (_name, theme) => {
    mockedTheme.mockReturnValue(theme);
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

  it('passes a role the caller asks for through on the retro theme', () => {
    mockedTheme.mockReturnValue(retro);
    render(
      <SkinPressable accessibilityRole="button" onPress={jest.fn()}>
        <Text>Retro button</Text>
      </SkinPressable>
    );

    expect(screen.getByRole('button')).toBeTruthy();
  });
});

describe('useSkinInk', () => {
  it('returns null on the flat theme', () => {
    mockedTheme.mockReturnValue(depth);
    render(<InkProbe tone="info" />);

    expect(screen.getByText('no ink')).toBeTruthy();
  });

  it('returns null for the neutral tone on the retro theme', () => {
    mockedTheme.mockReturnValue(retro);
    render(<InkProbe tone="neutral" />);

    expect(screen.getByText('no ink')).toBeTruthy();
  });

  it('returns the tone ink string for the info tone on the retro theme', () => {
    mockedTheme.mockReturnValue(retro);
    render(<InkProbe tone="info" />);

    expect(screen.getByText(/^ink:/)).toBeTruthy();
  });
});
