import { FLAT_SKIN, MEMPHIS_SKIN, MEMPHIS_SWATCHES, MEMPHIS_TONES } from '@/theme.skin';

export type SkinId = Skin['id'];

export type PlateSize = 'sm' | 'md' | 'lg';

export type SkinTone = {
  fill: string;
  ink: string;
  inkSoft: string;
  outline: string;
  plate: string;
};

export type ToneName = keyof typeof MEMPHIS_TONES | 'dark';

export const MACRO_TONES = {
  protein: 'lilac',
  carbs: 'primary',
  fat: 'yellow',
} as const satisfies Record<string, ToneName>;

type SkinShape = {
  outline: { regular: number; strong: number };
  outlineColor: string;
  plateOffset: Record<PlateSize, number>;
  cut: { chamfer: number; slant: number; jitter: number };
  pressTravel: number;
  decorDensity: number;
  hasBackground: boolean;
  backgroundStrength: number;
};

export type FlatSkin = SkinShape & {
  id: 'flat';
  displayFont: null;
  swatches: null;
  tones: null;
};

export type PlatedSkin = SkinShape & {
  id: 'memphis';
  displayFont: { family: string };
  swatches: typeof MEMPHIS_SWATCHES;
  tones: Record<ToneName, SkinTone>;
};

export type Skin = FlatSkin | PlatedSkin;

const LIST_CARD_TONES: readonly ToneName[] = ['cyan', 'pink', 'orange', 'lilac'];

export function listCardTone(index: number): ToneName {
  return LIST_CARD_TONES[index % LIST_CARD_TONES.length];
}

const LIST_TILTS = [-3, 2, -2, 3, -1];

export function tiltFor(index: number): number {
  return LIST_TILTS[index % LIST_TILTS.length];
}

type SkinGround = {
  card: string;
  ink: string;
  inkSecondary: string;
};

export type SkinLook = {
  isPlated: boolean;
  hasBackground: boolean;
  backgroundStrength: number;
};

export function resolveSkin(
  { isPlated: plated, hasBackground, backgroundStrength }: SkinLook,
  ground: SkinGround
): Skin {
  if (plated) {
    return {
      ...MEMPHIS_SKIN,
      hasBackground,
      backgroundStrength,
      outlineColor: MEMPHIS_SWATCHES.black,
      swatches: MEMPHIS_SWATCHES,
      tones: {
        ...MEMPHIS_TONES,
        dark: {
          fill: ground.card,
          ink: ground.ink,
          inkSoft: ground.inkSecondary,
          outline: ground.ink,
          plate: MEMPHIS_SWATCHES.purple,
        },
      },
    };
  }

  return {
    ...FLAT_SKIN,
    hasBackground,
    backgroundStrength,
    outlineColor: 'transparent',
    swatches: null,
    tones: null,
  };
}

export function isPlated(skin: Skin): skin is PlatedSkin {
  return skin.plateOffset.md > 0;
}

export function plateOffsetFor(skin: Skin, size: PlateSize): number {
  return skin.plateOffset[size];
}
