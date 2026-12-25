import { readFileSync } from 'fs';
import { join } from 'path';

const source = readFileSync(join(__dirname, '../NutritionGoalsBody.tsx'), 'utf8').replace(
  /\s+/g,
  ' '
);
const dateHalves = [
  ...source.matchAll(
    /<View className="([^"]*)"> <View className="min-w-0 flex-1 overflow-hidden"> <DatePickerInput/g
  ),
];
const FITS_ICON_DATE_AND_CLEAR_PX = 260;

describe('nutrition goals date rows', () => {
  it('keeps each date wide enough to read beside its clear button', () => {
    expect(dateHalves).toHaveLength(2);

    for (const [, className] of dateHalves) {
      const basis = Number(className.match(/basis-\[(\d+)px\]/)?.[1]);
      expect(basis).toBeGreaterThanOrEqual(FITS_ICON_DATE_AND_CLEAR_PX);
    }
  });
});
