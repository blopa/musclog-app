import { WIDGET_ACTIONS, widgetActionUrl } from '@/constants/widgetDeepLinks';
import { resolveTheme } from '@/theme';

import {
  buildNutritionWidgetSnapshot,
  CAMERA_WIDGET_URL,
  expiredWidgetSnapshot,
  INITIAL_CAMERA_SNAPSHOT,
  INITIAL_LOG_FOOD_SNAPSHOT,
  INITIAL_NUTRITION_SNAPSHOT,
  INITIAL_WIDGET_PALETTE,
  LOG_FOOD_WIDGET_URL,
  NUTRITION_WIDGET_URL,
  widgetColorWithAlpha,
  widgetPalette,
  widgetProgress,
  widgetTrackColor,
} from '../widgetSnapshot';

const date = new Date(2026, 9, 17, 12);
const input = {
  date,
  nutrients: { calories: 900, protein: 40, carbs: 110, fat: 20, fiber: 10 },
  goal: { totalCalories: 1800, protein: 80, carbs: 200, fats: 40 },
  palette: INITIAL_WIDGET_PALETTE,
  locale: 'en-US',
  translate: (key: string) => key,
};

const containsNull = (value: unknown): boolean =>
  value === null ||
  (typeof value === 'object' && Object.values(value as object).some((item) => containsNull(item)));

describe('nutrition widget snapshots', () => {
  it('never carries a null, which iOS UserDefaults rejects as NSNull', () => {
    expect(containsNull(INITIAL_NUTRITION_SNAPSHOT)).toBe(false);
    expect(containsNull(INITIAL_CAMERA_SNAPSHOT)).toBe(false);
    expect(containsNull(INITIAL_LOG_FOOD_SNAPSHOT)).toBe(false);
    expect(containsNull(buildNutritionWidgetSnapshot(input))).toBe(false);
    expect(containsNull(buildNutritionWidgetSnapshot({ ...input, goal: null }))).toBe(false);
  });

  it('uses digestible carbs and the resolved goals for finite, bounded progress', () => {
    const snapshot = buildNutritionWidgetSnapshot(input);
    expect(snapshot.state).toBe('ready');
    expect(snapshot.calorieProgress).toBe(0.5);
    expect(snapshot.macros.map((macro) => macro.progress)).toEqual([0.5, 0.5, 0.5]);
    expect(snapshot.macros[1].value).toBe('100 g');
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
    expect(widgetProgress(200, 100)).toBe(1);
    expect(widgetProgress(-1, 100)).toBe(0);
    expect(widgetProgress(NaN, 100)).toBe(0);
    expect(widgetProgress(100, 0)).toBe(0);
    expect(widgetProgress(100, Infinity)).toBe(0);
  });

  it('keeps actual totals when there is no goal without fabricating a zero target', () => {
    const snapshot = buildNutritionWidgetSnapshot({ ...input, goal: null });
    expect(snapshot.calories).toBe('900');
    expect(snapshot.calorieTarget).toBe('common.energyUnit.kcal');
    expect(snapshot.macros.every((macro) => macro.progress === 0)).toBe(true);
  });

  it('shows no amount and no progress in intuitive mode', () => {
    const snapshot = buildNutritionWidgetSnapshot({ ...input, hideAmounts: true });

    expect(snapshot.calories).toBe('—');
    expect(snapshot.calorieTarget).toBe('common.energyUnit.kcal');
    expect(snapshot.calorieProgress).toBe(0);
    expect(snapshot.macros.map((macro) => [macro.value, macro.progress])).toEqual([
      ['—', 0],
      ['—', 0],
      ['—', 0],
    ]);
    expect(containsNull(snapshot)).toBe(false);
  });

  it('derives a translucent track from the text color', () => {
    expect(widgetTrackColor('#0f1a16')).toBe('#0f1a161f');
    expect(widgetTrackColor('rgba(1, 2, 3, 0.5)')).toBe('rgba(1, 2, 3, 0.5)');
    expect(INITIAL_WIDGET_PALETTE.track).toBe(`${INITIAL_WIDGET_PALETTE.text}1f`);
  });

  it('composes a #rrggbbaa color at a clamped opacity', () => {
    expect(widgetColorWithAlpha('#0f1a16', 1)).toBe('#0f1a16ff');
    expect(widgetColorWithAlpha('#0f1a16', 0.32)).toBe('#0f1a1652');
    expect(widgetColorWithAlpha('#0f1a16', 0)).toBe('#0f1a1600');
    expect(widgetColorWithAlpha('#0f1a16', 3)).toBe('#0f1a16ff');
    expect(widgetColorWithAlpha('rgba(1, 2, 3, 0.5)', 0.5)).toBe('rgba(1, 2, 3, 0.5)');
  });

  it('publishes translated copy, the selected palette, and a localized date', () => {
    const snapshot = buildNutritionWidgetSnapshot({
      ...input,
      locale: 'nl-NL',
      palette: { ...input.palette, accent: '#123456' },
      translate: (key) => `nl:${key}`,
    });
    expect(snapshot.dateLabel).toBe(
      new Intl.DateTimeFormat('nl-NL', { month: 'short', day: 'numeric' }).format(date)
    );
    expect(snapshot.palette.accent).toBe('#123456');
    expect(snapshot.macros[0].label).toBe('nl:nutrition.macros.protein');
  });

  it('shows calories and the target in kilojoules without changing the inputs', () => {
    const kcal = buildNutritionWidgetSnapshot(input);
    const kj = buildNutritionWidgetSnapshot({ ...input, energyUnit: 'kj' });

    expect(kcal.calorieTarget).toContain('common.energyUnit.kcal');
    expect(kj.calorieTarget).toContain('common.energyUnit.kj');
    expect(Number(kj.calories)).toBe(Math.round(Number(kcal.calories) * 4.184));
    expect(kj.macros.map((macro) => macro.value)).toEqual(kcal.macros.map((macro) => macro.value));
  });

  it('expires to a refresh prompt instead of relabeling yesterday’s values as current', () => {
    const snapshot = buildNutritionWidgetSnapshot(input);
    const expired = expiredWidgetSnapshot(snapshot);
    expect(expired.state).toBe('stale');
    expect(expired.refreshMessage).toBe('widgets.refresh');
    expect(expired.calories).toBe('—');
    expect(expired.macros).toEqual([]);
    expect(expired.dateLabel).toBe(snapshot.dateLabel);
  });
});

describe('balance score tiles', () => {
  it('draws flat tiles from the accent with a hairline divider and no retro edges', () => {
    const flat = resolveTheme('kinetic-depth', { isPlated: false });
    const palette = widgetPalette(flat.colors, flat.skin);

    expect(palette.scoreTiles).toEqual({
      scoreFill: flat.colors.accent.primary,
      scoreInk: flat.colors.text.onAccent,
      noteFill: flat.colors.background.tint,
      noteInk: flat.colors.text.secondary,
      divider: widgetTrackColor(flat.colors.text.primary),
      dividerWidth: 1,
    });
    expect(palette.retro).toBeUndefined();
  });

  it('draws plated tiles from the skin tones and carries the retro outline and plate', () => {
    const plated = resolveTheme('kinetic-depth', { isPlated: true });
    const palette = widgetPalette(plated.colors, plated.skin);
    const skin = plated.skin as unknown as {
      tones: {
        primary: { fill: string; ink: string; outline: string; plate: string };
        dark: { fill: string; outline: string; plate: string };
      };
      outline: { regular: number };
      plateOffset: { sm: number; md: number };
    };

    expect(palette.scoreTiles).toMatchObject({
      scoreFill: skin.tones.primary.fill,
      scoreInk: skin.tones.primary.ink,
      noteFill: skin.tones.dark.fill,
      divider: skin.tones.dark.outline,
      dividerWidth: skin.outline.regular,
    });
    expect(palette.retro?.card).toEqual({
      fill: skin.tones.dark.fill,
      outline: skin.tones.dark.outline,
      plate: skin.tones.dark.plate,
      outlineWidth: skin.outline.regular,
      plateOffset: skin.plateOffset.md,
    });
    expect(palette.retro?.scoreTiles).toEqual({
      scoreOutline: skin.tones.primary.outline,
      scorePlate: skin.tones.primary.plate,
      noteOutline: skin.tones.dark.outline,
      notePlate: skin.tones.dark.plate,
      outlineWidth: skin.outline.regular,
      plateOffset: skin.plateOffset.sm,
    });
  });
});

describe('camera widget colours', () => {
  it('fills a flat theme with its accent and edges only a plated one', () => {
    const flat = resolveTheme('kinetic-depth', { isPlated: false });
    const plated = resolveTheme('kinetic-depth', { isPlated: true });

    expect(widgetPalette(flat.colors, flat.skin).camera).toEqual({
      fill: flat.colors.accent.primary,
      ink: flat.colors.text.onAccent,
    });
    expect(Object.keys(widgetPalette(plated.colors, plated.skin).camera ?? {})).toEqual([
      'fill',
      'ink',
      'outline',
      'plate',
    ]);
  });

  it('derives widget deep-link URLs from shared WIDGET_ACTIONS', () => {
    expect(NUTRITION_WIDGET_URL).toBe(widgetActionUrl(WIDGET_ACTIONS.Nutrition));
    expect(CAMERA_WIDGET_URL).toBe(widgetActionUrl(WIDGET_ACTIONS.SmartCamera));
    expect(LOG_FOOD_WIDGET_URL).toBe(widgetActionUrl(WIDGET_ACTIONS.LogFood));
  });
});
