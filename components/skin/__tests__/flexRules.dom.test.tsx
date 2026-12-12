import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { SkinBox, SkinPressable } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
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
