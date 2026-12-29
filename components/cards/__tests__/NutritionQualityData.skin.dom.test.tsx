import { render, screen } from '@testing-library/react';

import { NutritionQualityData } from '@/components/cards/NutritionQualityData';
import { useTheme } from '@/hooks/useTheme';
import { THEMES } from '@/theme';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  LANGUAGE_MULTIPLIERS: {},
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: jest.fn() }));
jest.mock('platework/src/hooks/useDisplayFont', () => ({
  useDisplayFont: () => ({ fontFamily: 'Rubik_800ExtraBold_Italic', fontStyle: 'normal' }),
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
  initReactI18next: { type: '3rdParty', init: () => undefined },
}));
jest.mock('react-native-gesture-handler', () => {
  const { ScrollView } = jest.requireActual('react-native');

  return { ScrollView };
});
jest.mock('lucide-react-native', () => {
  const icon =
    (name: string) =>
    ({ color }: { color?: string }) =>
      require('react').createElement('svg', { 'data-icon': name, 'data-color': color });

  return {
    Layers: icon('Layers'),
    Tag: icon('Tag'),
  };
});

const mockedTheme = jest.mocked(useTheme);
const depth = THEMES['kinetic-depth'];
const retro = THEMES['kinetic-retro'];

const sampleProps = {
  nutriScore: 'e',
  ecoScore: 'b',
  novaGroup: 4,
  labels: { vegetarian: true, palmOilFree: true },
};

function cssColor(value: string): string {
  const probe = document.createElement('div');
  probe.style.color = value;

  return probe.style.color;
}

describe('NutritionQualityData skin', () => {
  it('keeps the flat skin free of plates, stickers, and display font', () => {
    mockedTheme.mockReturnValue(depth);
    const { container } = render(<NutritionQualityData {...sampleProps} />);

    const nutriLabel = screen.getByText('food.logDetails.nutriScore') as HTMLElement;
    const ecoLabel = screen.getByText('food.logDetails.ecoScore') as HTMLElement;
    const nutriGrade = screen.getByText('E') as HTMLElement;
    const ecoGrade = screen.getByText('B') as HTMLElement;
    const novaNumber = screen.getByText('4') as HTMLElement;
    const novaDescription = screen.getByText('food.logDetails.nova4') as HTMLElement;
    const vegetarianLabel = screen.getByText('food.logDetails.labelVegetarian') as HTMLElement;
    const palmOilLabel = screen.getByText('food.logDetails.labelPalmOilFree') as HTMLElement;

    expect(nutriLabel.style.fontFamily).toBe('');
    expect(ecoLabel.style.fontFamily).toBe('');
    expect(nutriGrade.style.fontFamily).toBe('');
    expect(ecoGrade.style.fontFamily).toBe('');
    expect(novaNumber.style.fontFamily).toBe('');
    expect(novaDescription.style.fontFamily).toBe('');
    expect(vegetarianLabel.style.fontFamily).toBe('');
    expect(palmOilLabel.style.fontFamily).toBe('');

    const paddedPlates = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.paddingRight !== ''
    );
    expect(paddedPlates).toHaveLength(0);

    const nutriBadge = nutriGrade.parentElement as HTMLElement;
    expect(nutriBadge.style.width).toBe('68px');
    expect(nutriBadge.style.height).toBe('68px');
    expect(getComputedStyle(nutriBadge).borderTopLeftRadius).toBe('18px');
    expect(nutriBadge.style.borderWidth).toBe('');

    const layersIcon = container.querySelector('[data-icon="Layers"]');
    const tagIcon = container.querySelector('[data-icon="Tag"]');
    expect(layersIcon?.getAttribute('data-color')).toBe(depth.colors.text.secondary);
    expect(tagIcon?.getAttribute('data-color')).toBe(depth.colors.text.secondary);

    expect(vegetarianLabel.style.color).toBe(cssColor(depth.colors.accent.primary));
    const flatPill = vegetarianLabel.parentElement as HTMLElement;
    expect(cssColor(getComputedStyle(flatPill).borderTopColor)).toBe(
      cssColor(depth.colors.accent.primary)
    );
  });

  it('renders Nutri-Score, Eco-Score, NOVA group, and Labels with retro plates, stickers, and display font', () => {
    mockedTheme.mockReturnValue(retro);
    const { container } = render(<NutritionQualityData {...sampleProps} />);

    const offset = retro.skin.plateOffset.sm;
    const tones = retro.skin.tones!;

    const nutriLabel = screen.getByText('food.logDetails.nutriScore') as HTMLElement;
    const ecoLabel = screen.getByText('food.logDetails.ecoScore') as HTMLElement;
    const nutriGrade = screen.getByText('E') as HTMLElement;
    const ecoGrade = screen.getByText('B') as HTMLElement;
    const novaNumber = screen.getByText('4') as HTMLElement;
    const novaDescription = screen.getByText('food.logDetails.nova4') as HTMLElement;
    const vegetarianLabel = screen.getByText('food.logDetails.labelVegetarian') as HTMLElement;
    const palmOilLabel = screen.getByText('food.logDetails.labelPalmOilFree') as HTMLElement;

    for (const textNode of [
      nutriLabel,
      ecoLabel,
      nutriGrade,
      ecoGrade,
      novaNumber,
      novaDescription,
      vegetarianLabel,
      palmOilLabel,
    ]) {
      expect(textNode.style.fontFamily).toBe('Rubik_800ExtraBold_Italic');
    }

    const nutriFace = nutriGrade.parentElement as HTMLElement;
    const nutriWrapper = nutriFace.parentElement?.parentElement as HTMLElement;
    const nutriPlate = nutriWrapper.firstElementChild as HTMLElement;
    expect(nutriFace.style.width).toBe('68px');
    expect(nutriFace.style.height).toBe('68px');
    expect(getComputedStyle(nutriFace).borderTopLeftRadius).toBe('14px');
    expect(getComputedStyle(nutriFace).borderTopWidth).toBe(`${retro.skin.outline.strong}px`);
    expect(cssColor(getComputedStyle(nutriFace).borderTopColor)).toBe(
      cssColor(retro.skin.outlineColor)
    );
    expect(nutriPlate.style.backgroundColor).toBe(cssColor(tones.dark.plate));
    expect(getComputedStyle(nutriPlate).borderTopLeftRadius).toBe('14px');
    expect(nutriWrapper.style.width).toBe(`${68 + offset}px`);
    expect(nutriWrapper.style.paddingRight).toBe(`${offset}px`);
    expect(nutriWrapper.style.paddingBottom).toBe(`${offset}px`);
    expect(nutriWrapper.style.transform).toContain('rotate(-3deg)');

    const ecoFace = ecoGrade.parentElement as HTMLElement;
    const ecoWrapper = ecoFace.parentElement?.parentElement as HTMLElement;
    expect(getComputedStyle(ecoFace).borderTopWidth).toBe(`${retro.skin.outline.strong}px`);
    expect(ecoWrapper.style.transform).toContain('rotate(2deg)');

    const novaFace = novaNumber.parentElement as HTMLElement;
    const novaWrapper = novaFace.parentElement?.parentElement as HTMLElement;
    const novaPlate = novaWrapper.firstElementChild as HTMLElement;
    expect(novaFace.style.width).toBe('40px');
    expect(novaFace.style.height).toBe('40px');
    expect(getComputedStyle(novaFace).borderTopLeftRadius).toBe('10px');
    expect(getComputedStyle(novaFace).borderTopWidth).toBe(`${retro.skin.outline.regular}px`);
    expect(novaPlate.style.backgroundColor).toBe(cssColor(tones.dark.plate));
    expect(getComputedStyle(novaPlate).borderTopLeftRadius).toBe('10px');
    expect(novaWrapper.style.width).toBe(`${40 + offset}px`);
    expect(novaWrapper.style.transform).toContain('rotate(2deg)');

    const layersIcon = container.querySelector('[data-icon="Layers"]');
    const tagIcon = container.querySelector('[data-icon="Tag"]');
    expect(layersIcon?.getAttribute('data-color')).toBe(tones.cyan.ink);
    expect(tagIcon?.getAttribute('data-color')).toBe(tones.yellow.ink);

    expect(vegetarianLabel.style.color).toBe(cssColor(tones.primary.ink));
    expect(palmOilLabel.style.color).toBe(cssColor(tones.primary.ink));

    const shadowed = Array.from(container.querySelectorAll<HTMLElement>('div')).filter(
      (node) => node.style.boxShadow !== ''
    );
    expect(shadowed).toHaveLength(0);
  });
});
