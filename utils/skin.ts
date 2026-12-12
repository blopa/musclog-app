import { FLAT_SKIN, MEMPHIS_SKIN, MEMPHIS_SWATCHES, MEMPHIS_TONES } from '@/theme.skin';

export type SkinId = 'flat' | 'memphis';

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

export type Skin = {
  id: SkinId;
  outline: { regular: number; strong: number };
  outlineColor: string;
  plateOffset: Record<PlateSize, number>;
  cut: { chamfer: number; slant: number; jitter: number };
  pressTravel: number;
  decorDensity: number;
  displayFont: { family: string } | null;
  swatches: typeof MEMPHIS_SWATCHES | null;
  tones: Record<ToneName, SkinTone> | null;
};

type SkinGround = {
  card: string;
  ink: string;
  inkSecondary: string;
};

export function resolveSkin(id: SkinId, ground: SkinGround): Skin {
  if (id === 'memphis') {
    return {
      ...MEMPHIS_SKIN,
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

  return { ...FLAT_SKIN, outlineColor: 'transparent', swatches: null, tones: null };
}

export function isPlated(skin: Skin): boolean {
  return skin.plateOffset.md > 0;
}

export function plateOffsetFor(skin: Skin, size: PlateSize): number {
  return skin.plateOffset[size];
}
