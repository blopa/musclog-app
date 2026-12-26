import { fireEvent, render, screen } from '@testing-library/react';
import { Dumbbell } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { GenericCard } from '@/components/cards/GenericCard';
import { ActivityHeatmapStrip } from '@/components/charts/ActivityHeatmapStrip';
import { PlatedOptionCard } from '@/components/skin/PlatedOptionRow';
import { PlatedStatTile } from '@/components/skin/PlatedStatTile';
import { SkinBox, SkinPressable } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { StatStrip } from '@/components/StatStrip';
import { Button } from '@/components/theme/Button';
import { ChartTooltipProvider } from '@/context/ChartTooltipContext';
import { useSurfaceColor } from '@/context/SurfaceColorContext';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';
import { isPlated } from '@/utils/skin';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: { language: 'en-US' } }) }));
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
    ['a split stat readout', <PlatedStatTile tone="orange" label="Protein" value="111" />],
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

  it('bounds the compact stats plates and their contents by strict rules, including tappable cells', () => {
    const { skin } = THEMES['kinetic-retro'];
    if (!isPlated(skin)) throw new Error('Expected the plated theme');
    const onPress = jest.fn();
    render(
      <StatStrip
        items={[
          { key: 'protein', value: '111', label: 'Protein', valueColor: '#fff' },
          {
            key: 'carbs',
            value: '312',
            label: 'Carbs',
            valueColor: '#fff',
            onPress,
            accessibilityLabel: 'Carbs details',
          },
        ]}
        palette={{ background: '#000', border: '#fff', label: '#fff', unit: '#fff' }}
        platedSkin={skin}
      />
    );

    for (const [key, value] of [
      ['stat-readout-protein', '111'],
      ['stat-plate-carbs', '312'],
    ]) {
      const plate = screen.getByTestId(key);
      expect(rulesOf(holderOf(plate)!)).toBe('strict');
      expect(rulesOf(screen.getByText(value, { exact: false }))).toBe('strict');
    }

    const carbsBody = screen.getByText('312').parentElement?.parentElement;
    expect(screen.getByText('312').style.lineHeight).toBe('24px');
    expect(carbsBody?.style.flexBasis).toBe('auto');
    expect(carbsBody?.style.flexShrink).toBe('0');

    fireEvent.click(screen.getByRole('button', { name: 'Carbs details' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('bounds the 30-day heatmap lane and its day cells by strict rules', () => {
    render(
      <ChartTooltipProvider>
        <ActivityHeatmapStrip
          rows={[
            {
              key: 'training',
              label: 'Training',
              icon: Dumbbell,
              days: [],
              describeValue: (value) => `${value} workouts`,
            },
          ]}
          dayCount={30}
          endDate={new Date(2026, 11, 18)}
          title="Last 30 days"
        />
      </ChartTooltipProvider>
    );

    const days = screen.getAllByRole('button');
    expect(days).toHaveLength(30);
    const day = days[0];
    const faceRules = day.closest('[data-layout]')!;
    expect(faceRules.getAttribute('data-layout')).toBe('strict');
    fireEvent.click(day);
    expect(screen.getByRole('heading').textContent).toContain('0 workouts');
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
