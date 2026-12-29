import type { ToneName } from 'platework/src/theme/skin';

export * from 'platework/src/theme/skin';

export const MACRO_TONES = {
  protein: 'lilac',
  carbs: 'primary',
  fat: 'yellow',
} as const satisfies Record<string, ToneName>;

export const ENERGY_TONE: ToneName = 'orange';
