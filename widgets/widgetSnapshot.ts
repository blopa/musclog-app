import { isPlated } from 'platework/src/theme/skin';
import { formatAppInteger } from 'platework/src/utils/formatAppNumber';

import { ENERGY_UNIT_LABEL_KEYS, type EnergyUnit } from '@/constants/settings';
import type { Theme } from '@/theme';
import { digestibleCarbs } from '@/utils/carbsConvention';
import { energyToDisplay } from '@/utils/energyUnit';

// eslint-disable-next-line no-relative-import-paths/no-relative-import-paths -- Expo's initial-layout registry stubs project aliases.
import { WIDGET_ACTIONS, widgetActionUrl } from '../constants/widgetDeepLinks';
// eslint-disable-next-line no-relative-import-paths/no-relative-import-paths -- Must resolve in the isolated initial-layout registry.
import { themeColorsById } from '../node_modules/platework/theme/tokens';
// eslint-disable-next-line no-relative-import-paths/no-relative-import-paths -- Expo's initial-layout registry stubs project aliases.
import { DEFAULT_THEME_BY_MODE } from '../theme.registry';

export type WidgetPalette = {
  background: string;
  text: string;
  secondary: string;
  accent: string;
  protein: string;
  carbs: string;
  fat: string;
  track: string;
  // Optional so stored snapshots from older builds still render. Only plated skins set the edges.
  camera?: { fill: string; ink: string; outline?: string; plate?: string };
  scoreTiles?: {
    scoreFill: string;
    scoreInk: string;
    noteFill: string;
    noteInk: string;
    divider: string;
    dividerWidth: number;
  };
  // Optional so stored snapshots from older builds still render as flat widgets.
  retro?: {
    card?: {
      fill: string;
      outline: string;
      plate: string;
      outlineWidth: number;
      plateOffset: number;
    };
    scoreTiles?: {
      scoreOutline: string;
      scorePlate: string;
      noteOutline: string;
      notePlate: string;
      outlineWidth: number;
      plateOffset: number;
    };
    activity: {
      activeFill: string;
      emptyFill: string;
      cellEdge: string;
      // Optional so a cached snapshot from the frame-removal build still works.
      chrome?: {
        labelFill: string;
        labelInk: string;
        workoutFill: string;
        workoutInk: string;
        foodFill: string;
        foodInk: string;
        laneFill: string;
        laneOutline: string;
        lanePlate: string;
      };
    };
  };
};

export type NutritionWidgetState = 'ready' | 'stale';

export type NutritionWidgetSnapshot = {
  state: NutritionWidgetState;
  dateLabel: string;
  calories: string;
  calorieTarget: string;
  calorieProgress: number;
  macros: {
    label: string;
    shortLabel: string;
    value: string;
    progress: number;
    color: string;
  }[];
  palette: WidgetPalette;
  refreshMessage: string;
  url: string;
};

export type ShortcutPlatedLayers = {
  plateEdge: string;
  plate: string;
  edge: string;
  face: string;
  markShadow: string;
  markEdge: string;
  mark: string;
};

export type ShortcutWidgetSnapshot = {
  label: string;
  palette: WidgetPalette;
  /** Empty when there is no artwork; never null, which UserDefaults rejects as NSNull. */
  imageUri: string;
  layers?: ShortcutPlatedLayers;
  url: string;
};

// Every palette color is `#rrggbb`; the widget runtimes read `#rrggbbaa` in CSS byte order.
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const TRACK_OPACITY = 0x1f / 255;

export function widgetColorWithAlpha(color: string, opacity: number): string {
  if (!HEX_COLOR.test(color)) {
    return color;
  }

  const alpha = Math.round(Math.min(1, Math.max(0, opacity)) * 255);

  return `${color}${alpha.toString(16).padStart(2, '0')}`;
}

export function widgetTrackColor(text: string): string {
  return widgetColorWithAlpha(text, TRACK_OPACITY);
}

export function widgetPalette(
  colors: Pick<Theme['colors'], 'background' | 'text' | 'accent' | 'macros'>,
  skin?: Theme['skin']
): WidgetPalette {
  const plated = skin && isPlated(skin) ? skin.tones.primary : null;

  return {
    background: colors.background.primary,
    text: colors.text.primary,
    secondary: colors.text.secondary,
    accent: colors.accent.primary,
    protein: colors.macros.protein.bg,
    carbs: colors.macros.carbs.bg,
    fat: colors.macros.fat.bg,
    track: widgetTrackColor(colors.text.primary),
    camera: plated
      ? { fill: plated.fill, ink: plated.ink, outline: plated.outline, plate: plated.plate }
      : { fill: colors.accent.primary, ink: colors.text.onAccent },
    scoreTiles:
      skin && isPlated(skin)
        ? {
            scoreFill: skin.tones.primary.fill,
            scoreInk: skin.tones.primary.ink,
            noteFill: skin.tones.dark.fill,
            noteInk: colors.text.secondary,
            divider: skin.tones.dark.outline,
            dividerWidth: skin.outline.regular,
          }
        : {
            scoreFill: colors.accent.primary,
            scoreInk: colors.text.onAccent,
            noteFill: colors.background.tint,
            noteInk: colors.text.secondary,
            divider: widgetTrackColor(colors.text.primary),
            dividerWidth: 1,
          },
    ...(skin &&
      isPlated(skin) && {
        retro: {
          card: {
            fill: skin.tones.dark.fill,
            outline: skin.tones.dark.outline,
            plate: skin.tones.dark.plate,
            outlineWidth: skin.outline.regular,
            plateOffset: skin.plateOffset.md,
          },
          scoreTiles: {
            scoreOutline: skin.tones.primary.outline,
            scorePlate: skin.tones.primary.plate,
            noteOutline: skin.tones.dark.outline,
            notePlate: skin.tones.dark.plate,
            outlineWidth: skin.outline.regular,
            plateOffset: skin.plateOffset.sm,
          },
          activity: {
            activeFill: skin.tones.primary.fill,
            emptyFill: colors.background.cardElevated,
            cellEdge: colors.background.primary,
            chrome: {
              labelFill: skin.tones.yellow.fill,
              labelInk: skin.tones.yellow.ink,
              workoutFill: skin.tones.cyan.fill,
              workoutInk: skin.tones.cyan.ink,
              foodFill: skin.tones.primary.fill,
              foodInk: skin.tones.primary.ink,
              laneFill: colors.background.cardElevated,
              laneOutline: skin.tones.paper.outline,
              lanePlate: skin.tones.primary.plate,
            },
          },
        },
      }),
  };
}

export const INITIAL_WIDGET_PALETTE = widgetPalette(themeColorsById[DEFAULT_THEME_BY_MODE.dark]);
export const NUTRITION_WIDGET_URL = widgetActionUrl(WIDGET_ACTIONS.Nutrition);
export const CAMERA_WIDGET_URL = widgetActionUrl(WIDGET_ACTIONS.SmartCamera);
export const LOG_FOOD_WIDGET_URL = widgetActionUrl(WIDGET_ACTIONS.LogFood);
export const INITIAL_NUTRITION_SNAPSHOT: NutritionWidgetSnapshot = {
  state: 'stale',
  dateLabel: 'Musclog',
  calories: '—',
  calorieTarget: '',
  calorieProgress: 0,
  macros: [],
  palette: INITIAL_WIDGET_PALETTE,
  refreshMessage: 'Open Musclog to refresh',
  url: NUTRITION_WIDGET_URL,
};
export const INITIAL_CAMERA_SNAPSHOT: ShortcutWidgetSnapshot = {
  label: 'Smart Camera',
  palette: INITIAL_WIDGET_PALETTE,
  imageUri: '',
  url: CAMERA_WIDGET_URL,
};

export const INITIAL_LOG_FOOD_SNAPSHOT: ShortcutWidgetSnapshot = {
  label: 'Log food',
  palette: INITIAL_WIDGET_PALETTE,
  imageUri: '',
  url: LOG_FOOD_WIDGET_URL,
};

const HIDDEN_AMOUNT = '—';

const nonNegative = (value: number) => (Number.isFinite(value) ? Math.max(0, value) : 0);

export function widgetProgress(value: number, target: number): number {
  return target > 0 && Number.isFinite(target) ? Math.min(1, nonNegative(value) / target) : 0;
}

export function buildNutritionWidgetSnapshot({
  date,
  nutrients,
  goal,
  palette,
  locale,
  translate,
  energyUnit = 'kcal',
  hideAmounts = false,
}: {
  date: Date;
  nutrients: { calories: number; protein: number; carbs: number; fat: number; fiber: number };
  goal: { totalCalories: number; protein: number; carbs: number; fats: number } | null;
  palette: WidgetPalette;
  locale: string;
  translate: (key: string) => string;
  energyUnit?: EnergyUnit;
  hideAmounts?: boolean;
}): NutritionWidgetSnapshot {
  const carbs = digestibleCarbs(nutrients.carbs, nutrients.fiber);
  const unitLabel = translate(ENERGY_UNIT_LABEL_KEYS[energyUnit]);
  const macros = [
    {
      key: 'protein',
      label: 'nutrition.macros.protein',
      shortLabel: 'dailySummaryCard.proteinShort',
      value: nutrients.protein,
      target: goal?.protein,
    },
    {
      key: 'carbs',
      label: 'nutrition.carbs',
      shortLabel: 'dailySummaryCard.carbsShort',
      value: carbs,
      target: goal?.carbs,
    },
    {
      key: 'fat',
      label: 'nutrition.fat',
      shortLabel: 'dailySummaryCard.fatsShort',
      value: nutrients.fat,
      target: goal?.fats,
    },
  ] as const;

  const snapshot: NutritionWidgetSnapshot = {
    state: 'ready',
    dateLabel: new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date),
    calories: formatAppInteger(
      locale,
      Math.round(energyToDisplay(nonNegative(nutrients.calories), energyUnit))
    ),
    calorieTarget: goal
      ? `/ ${formatAppInteger(
          locale,
          Math.round(energyToDisplay(nonNegative(goal.totalCalories), energyUnit))
        )} ${unitLabel}`
      : unitLabel,
    calorieProgress: widgetProgress(nutrients.calories, goal?.totalCalories ?? 0),
    macros: macros.map(({ key, label, shortLabel, value, target }) => ({
      label: translate(label),
      shortLabel: translate(shortLabel),
      value: `${formatAppInteger(locale, Math.round(nonNegative(value)))} g`,
      progress: widgetProgress(value, target ?? 0),
      color: palette[key],
    })),
    palette,
    refreshMessage: translate('widgets.refresh'),
    url: NUTRITION_WIDGET_URL,
  };

  return hideAmounts
    ? {
        ...snapshot,
        calories: HIDDEN_AMOUNT,
        calorieTarget: unitLabel,
        calorieProgress: 0,
        macros: snapshot.macros.map((macro) => ({ ...macro, value: HIDDEN_AMOUNT, progress: 0 })),
      }
    : snapshot;
}

export function expiredWidgetSnapshot(snapshot: NutritionWidgetSnapshot): NutritionWidgetSnapshot {
  return {
    ...snapshot,
    state: 'stale',
    calories: HIDDEN_AMOUNT,
    calorieTarget: '',
    calorieProgress: 0,
    macros: [],
  };
}
