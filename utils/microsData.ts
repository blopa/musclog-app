export type Grams = number;

export interface MicrosData {
  sugar?: Grams;
  alcohol?: Grams;
  monoFat?: Grams;
  polyFat?: Grams;

  monounsaturatedFat?: Grams;
  saturatedFat?: Grams;
  transFat?: Grams;
  unsaturatedFat?: Grams;

  zinc?: Grams;
  vitaminK?: Grams;
  vitaminC?: Grams;
  vitaminB12?: Grams;
  vitaminA?: Grams;
  vitaminE?: Grams;
  thiamin?: Grams;
  selenium?: Grams;
  vitaminB6?: Grams;
  pantothenicAcid?: Grams;
  niacin?: Grams;
  calcium?: Grams;
  iodine?: Grams;
  molybdenum?: Grams;
  vitaminD?: Grams;
  manganese?: Grams;
  magnesium?: Grams;
  folicAcid?: Grams;
  copper?: Grams;
  iron?: Grams;
  chromium?: Grams;
  caffeine?: Grams;
  cholesterol?: Grams;
  phosphorus?: Grams;
  chloride?: Grams;
  folate?: Grams;
  biotin?: Grams;
  sodium?: Grams;
  riboflavin?: Grams;
  potassium?: Grams;

  [key: string]: number | undefined;
}
