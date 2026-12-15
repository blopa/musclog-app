import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { PlatedOptionCard } from '@/components/skin/PlatedOptionRow';
import { SkinBox, SkinPressable } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { Button } from '@/components/theme/Button';
import { useSurfaceColor } from '@/context/SurfaceColorContext';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  experimental_LayoutConformance: ({ mode, children }: { mode: string; children: ReactNode }) =>
    require('react').createElement('div', { 'data-layout': mode }, children),
}));

const mockedTheme = jest.mocked(useTheme);
const rulesOf = (element: Element) =>
  element.closest('[data-layout]')?.getAttribute('data-layout') ?? null;

const grows = (element: Element) => Number(getComputedStyle(element).flexGrow) > 0;

function holderOf(element: Element): Element | null {
  let holder = element.parentElement;
  while (holder?.hasAttribute('data-layout')) {
    holder = holder.parentElement;
  }

  return holder;
}

const boxesStretchedOnPhones = (container: Element) =>
  Array.from(container.querySelectorAll('*'))
    .filter((element) => !element.hasAttribute('data-layout') && grows(element))
    .map(holderOf)
    .filter((holder) => holder !== null && holder !== container && rulesOf(holder) === null);

// Android and iOS stretch a plate over the whole screen under their default rules, because its
// layers use `flexGrow`; the browser rules do not.
describe('plated layout rules', () => {
  beforeEach(() => mockedTheme.mockReturnValue(THEMES['kinetic-retro']));

  it('lays the plate out by browser rules and what is inside it by the usual ones', () => {
    render(
      <SkinSurface testID="surface">
        <Text>Content</Text>
      </SkinSurface>
    );

    expect(rulesOf(screen.getByTestId('surface'))).toBe('strict');
    expect(rulesOf(screen.getByText('Content').parentElement!)).toBe('compatibility');
  });

  it.each([
    ['SkinBox', SkinBox],
    ['SkinPressable', SkinPressable],
  ])('also covers the wrapper %s grows its plate inside', (_name, Component) => {
    render(
      <Component testID="box">
        <Text>Content</Text>
      </Component>
    );

    const holder = screen.getByText('Content').parentElement!;
    const face = holder.closest('[data-layout]')!.parentElement!;

    expect(rulesOf(screen.getByTestId('box'))).toBe('strict');
    expect(rulesOf(holder)).toBe('compatibility');
    expect(rulesOf(face)).toBe('strict');
  });

  it.each([
    ['an auto width Button', <Button label="Now" width="auto" />],
    ['a full width Button', <Button label="Now" width="full" />],
    ['a sharing Button', <Button label="Now" width="flex-1" />],
    ['a disabled Button', <Button label="Now" width="auto" disabled />],
    ['a SkinBox', <SkinBox>Content</SkinBox>],
    ['a SkinPressable', <SkinPressable>Content</SkinPressable>],
    [
      'a filling pressable card',
      <GenericCard isPressable fill onPress={jest.fn()}>
        <Text>Content</Text>
      </GenericCard>,
    ],
    [
      'a list row',
      <PlatedOptionCard index={0} selected={false}>
        {() => <Text>Content</Text>}
      </PlatedOptionCard>,
    ],
  ])('leaves no box of %s to stretch over the screen', (_name, element) => {
    const { container } = render(element);

    expect(Array.from(container.querySelectorAll('*')).some(grows)).toBe(true);
    expect(boxesStretchedOnPhones(container)).toEqual([]);
  });

  it('keeps the usual rules for a surface its parent bounds, whose body fills it', () => {
    render(
      <SkinSurface testID="sheet" constrainContent>
        <Text>Content</Text>
      </SkinSurface>
    );

    expect(rulesOf(screen.getByTestId('sheet'))).toBe('compatibility');
  });

  it('leaves the flat skin alone', () => {
    mockedTheme.mockReturnValue(THEMES['kinetic-depth']);
    const { container } = render(
      <SkinBox>
        <SkinSurface>
          <Text>Content</Text>
        </SkinSurface>
      </SkinBox>
    );

    expect(container.querySelector('[data-layout]')).toBeNull();
  });
});

describe('plated surface colour', () => {
  function Probe() {
    return <Text>{useSurfaceColor()}</Text>;
  }

  it('tells what is inside a plate the colour it sits on, for its edge fades', () => {
    const retro = THEMES['kinetic-retro'];
    mockedTheme.mockReturnValue(retro);
    render(
      <SkinSurface>
        <Probe />
      </SkinSurface>
    );

    expect(screen.getByText(retro.skin.tones!.dark.fill)).toBeTruthy();
  });
});
