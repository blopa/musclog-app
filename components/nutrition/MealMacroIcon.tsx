import { DECORATIVE_SVG_PROPS } from 'platework/src/utils/decorativeSvgProps';
import Svg from 'react-native-svg';

import { STICKER_ART, type StickerName } from '@/components/nutrition/mealMacroStickers';
import { type DominantMacro, dominantMacro, type MacroGrams } from '@/utils/dominantMacro';
import { macroIconVariant } from '@/utils/macroIconVariant';

const MACRO_STICKERS: Record<DominantMacro, readonly [StickerName, StickerName, StickerName]> = {
  protein: ['drumstick', 'chickpeas', 'friedEgg'],
  carbs: ['potato', 'rice', 'bread'],
  fat: ['avocado', 'peanuts', 'cheese'],
};

type MealMacroIconProps = {
  macros: MacroGrams;
  size: number;
  id?: string;
};

export function MealMacroIcon({ macros, size, id }: MealMacroIconProps) {
  const macro = dominantMacro(macros);
  const sticker = macro
    ? MACRO_STICKERS[macro][
        id === undefined ? 0 : macroIconVariant(id, MACRO_STICKERS[macro].length)
      ]
    : 'plate';

  return (
    <Svg {...DECORATIVE_SVG_PROPS} width={size} height={size} viewBox="0 0 512 512">
      {STICKER_ART[sticker]()}
    </Svg>
  );
}
