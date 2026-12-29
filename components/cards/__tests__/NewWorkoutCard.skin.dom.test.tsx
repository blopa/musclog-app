import { fireEvent, render, screen } from '@testing-library/react';
import { Dumbbell } from 'lucide-react-native';
import { useIsCramped } from 'platework/src/hooks/useIsCramped';

import { NewWorkoutCard } from '@/components/cards/NewWorkoutCard';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useIsCramped', () => ({ useIsCramped: jest.fn() }));
jest.mock('expo-font', () => ({
  isLoaded: () => true,
  loadAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('lucide-react-native', () => {
  const icon = (name: string) => (props: { color?: string }) =>
    require('react').createElement('svg', {
      'data-icon': name,
      'data-color': props.color,
    });

  return new Proxy(
    { __esModule: true },
    {
      get: (target, name) =>
        name in target ? target[name as keyof typeof target] : icon(String(name)),
    }
  );
});

const mockedTheme = jest.mocked(useTheme);
const mockedCramped = jest.mocked(useIsCramped);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

describe('NewWorkoutCard skin', () => {
  beforeEach(() => {
    mockedCramped.mockReturnValue(false);
  });

  it('keeps flat surface, tinted icon container, text, and press on kinetic-depth', () => {
    mockedTheme.mockReturnValue(depth);
    const onPress = jest.fn();
    const renderIcon = jest.fn((color: string) => <Dumbbell color={color} />);

    const { container } = render(
      <NewWorkoutCard
        stickerTone="cyan"
        stickerTilt={2}
        icon={renderIcon}
        title="External AI"
        subtitle="Paste a routine"
        onPress={onPress}
      />
    );

    const title = screen.getByText('External AI');
    expect(title).toBeTruthy();
    expect(screen.getByText('Paste a routine')).toBeTruthy();
    expect(title.style.fontFamily).toBe('');
    expect(renderIcon).toHaveBeenCalledWith(depth.colors.text.secondary);
    expect(
      Array.from(container.querySelectorAll<HTMLElement>('div')).some(
        (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
      )
    ).toBe(false);

    fireEvent.click(title);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('passes flatIconColor to icon callback on flat themes', () => {
    mockedTheme.mockReturnValue(depth);
    const renderIcon = jest.fn((color: string) => <Dumbbell color={color} />);

    const { container } = render(
      <NewWorkoutCard
        icon={renderIcon}
        flatIconColor={depth.colors.accent.primary}
        title="Free Training"
        onPress={jest.fn()}
      />
    );

    expect(renderIcon).toHaveBeenCalledWith(depth.colors.accent.primary);
    expect(container.querySelector('[data-icon="Dumbbell"]')?.getAttribute('data-color')).toBe(
      depth.colors.accent.primary
    );
  });

  it('renders Sticker with plate offset, passes tone ink to icon, and applies display font on kinetic-retro', () => {
    mockedTheme.mockReturnValue(retro);
    const onPress = jest.fn();
    const renderIcon = jest.fn((color: string) => <Dumbbell color={color} />);

    const { container } = render(
      <NewWorkoutCard
        stickerTone="cyan"
        stickerTilt={2}
        icon={renderIcon}
        title="External AI"
        subtitle="Paste a routine"
        onPress={onPress}
      />
    );

    const title = screen.getByText('External AI');
    const expectedInk = retro.skin.tones!.cyan.ink;
    const expectedFootprint = retro.size['12'] + retro.skin.plateOffset.sm;
    const platedNodes = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight === `${retro.skin.plateOffset.sm}px`
    );
    const stickerNode = platedNodes.find((node) => node.style.width === `${expectedFootprint}px`);

    expect(platedNodes.length).toBeGreaterThanOrEqual(2);
    expect(stickerNode).toBeTruthy();
    expect(renderIcon).toHaveBeenCalledWith(expectedInk);
    expect(container.querySelector('[data-icon="Dumbbell"]')?.getAttribute('data-color')).toBe(
      expectedInk
    );
    expect(title.style.fontFamily).toBe(retro.skin.displayFont!.family);

    fireEvent.click(title);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('supports a ReactNode icon and hides the sticker when cramped', () => {
    mockedTheme.mockReturnValue(retro);
    const { container, rerender } = render(
      <NewWorkoutCard
        icon={<Dumbbell color={retro.colors.accent.primary} />}
        title="Static Icon"
        onPress={jest.fn()}
      />
    );

    expect(container.querySelector('[data-icon="Dumbbell"]')?.getAttribute('data-color')).toBe(
      retro.colors.accent.primary
    );

    mockedCramped.mockReturnValue(true);
    rerender(
      <NewWorkoutCard
        icon={<Dumbbell color={retro.colors.accent.primary} />}
        title="Static Icon"
        onPress={jest.fn()}
      />
    );

    expect(container.querySelector('[data-icon="Dumbbell"]')).toBeNull();
    expect(screen.getByText('Static Icon')).toBeTruthy();
  });
});
