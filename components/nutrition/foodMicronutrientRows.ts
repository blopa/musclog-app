import type { TFunction } from 'i18next';
import {
  Apple,
  Battery,
  Beaker,
  Carrot,
  Droplet,
  Heart,
  IceCream,
  Leaf,
  type LucideIcon,
  Pill,
  Shield,
  Stethoscope,
  Sun,
  TestTube,
  Thermometer,
  Waves,
  Wine,
  Zap,
} from 'lucide-react-native';
import type { BigNumberInputVariant } from 'platework/src/components/BigNumberInput';

import type { MicronutrientFormKey } from '@/components/MicronutrientsExpandableSection';
import type { Theme } from '@/theme';
import { MICRO_DISPLAY_UNIT, type MicroUnit } from '@/utils/nutrientUnits';

export type FoodMicronutrientRow = {
  key: MicronutrientFormKey;
  label: string;
  icon: LucideIcon;
  iconColor: (theme: Theme) => string;
  variant: BigNumberInputVariant;
};

function unitLabel(t: TFunction, unit: MicroUnit): string {
  switch (unit) {
    case 'g':
      return t('common.units.g');
    case 'mg':
      return t('dietBalance.units.mg');
    case 'mcg':
      return t('dietBalance.units.mcg');
  }
}

export function foodMicronutrientRows(t: TFunction): FoodMicronutrientRow[] {
  const rows: FoodMicronutrientRow[] = [
    {
      key: 'sugar',
      label: t('food.newCustomFood.sugar'),
      icon: IceCream,
      iconColor: (theme) => theme.colors.status.pink,
      variant: 'accent',
    },
    {
      key: 'alcohol',
      label: t('food.newCustomFood.alcohol'),
      icon: Wine,
      iconColor: (theme) => theme.colors.status.indigo,
      variant: 'info',
    },
    {
      key: 'polyFat',
      label: t('food.newCustomFood.polyunsatFat'),
      icon: Waves,
      iconColor: (theme) => theme.colors.status.purple,
      variant: 'warning',
    },
    {
      key: 'monounsaturatedFat',
      label: t('food.newCustomFood.monounsatFat'),
      icon: Droplet,
      iconColor: (theme) => theme.colors.accent.primary,
      variant: 'success',
    },
    {
      key: 'saturatedFat',
      label: t('food.newCustomFood.saturatedFat'),
      icon: Heart,
      iconColor: (theme) => theme.colors.status.errorLight,
      variant: 'error',
    },
    {
      key: 'transFat',
      label: t('food.newCustomFood.transFat'),
      icon: Zap,
      iconColor: (theme) => theme.colors.status.amber,
      variant: 'warning',
    },
    {
      key: 'unsaturatedFat',
      label: t('food.newCustomFood.unsaturatedFat'),
      icon: Waves,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'success',
    },
    {
      key: 'zinc',
      label: t('food.newCustomFood.zinc'),
      icon: Shield,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'vitaminK',
      label: t('food.newCustomFood.vitaminK'),
      icon: Pill,
      iconColor: (theme) => theme.colors.status.purpleLight,
      variant: 'accent',
    },
    {
      key: 'vitaminC',
      label: t('food.newCustomFood.vitaminC'),
      icon: Sun,
      iconColor: (theme) => theme.colors.status.amber,
      variant: 'warning',
    },
    {
      key: 'vitaminB12',
      label: t('food.newCustomFood.vitaminB12'),
      icon: Thermometer,
      iconColor: (theme) => theme.colors.status.pink,
      variant: 'accent',
    },
    {
      key: 'vitaminA',
      label: t('food.newCustomFood.vitaminA'),
      icon: Carrot,
      iconColor: (theme) => theme.colors.status.amber,
      variant: 'warning',
    },
    {
      key: 'vitaminE',
      label: t('food.newCustomFood.vitaminE'),
      icon: Leaf,
      iconColor: (theme) => theme.colors.status.amber,
      variant: 'warning',
    },
    {
      key: 'thiamin',
      label: t('food.newCustomFood.thiamin'),
      icon: Pill,
      iconColor: (theme) => theme.colors.status.indigo,
      variant: 'info',
    },
    {
      key: 'selenium',
      label: t('food.newCustomFood.selenium'),
      icon: Beaker,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'vitaminB6',
      label: t('food.newCustomFood.vitaminB6'),
      icon: Thermometer,
      iconColor: (theme) => theme.colors.status.purpleLight,
      variant: 'accent',
    },
    {
      key: 'pantothenicAcid',
      label: t('food.newCustomFood.pantothenicAcid'),
      icon: Apple,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'success',
    },
    {
      key: 'niacin',
      label: t('food.newCustomFood.niacin'),
      icon: Pill,
      iconColor: (theme) => theme.colors.status.indigo,
      variant: 'info',
    },
    {
      key: 'calcium',
      label: t('food.newCustomFood.calcium'),
      icon: Battery,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'iodine',
      label: t('food.newCustomFood.iodine'),
      icon: TestTube,
      iconColor: (theme) => theme.colors.status.purpleLight,
      variant: 'accent',
    },
    {
      key: 'molybdenum',
      label: t('food.newCustomFood.molybdenum'),
      icon: Beaker,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'vitaminD',
      label: t('food.newCustomFood.vitaminD'),
      icon: Sun,
      iconColor: (theme) => theme.colors.status.amber,
      variant: 'warning',
    },
    {
      key: 'manganese',
      label: t('food.newCustomFood.manganese'),
      icon: Beaker,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'magnesium',
      label: t('food.newCustomFood.magnesium'),
      icon: Battery,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'folicAcid',
      label: t('food.newCustomFood.folicAcid'),
      icon: Pill,
      iconColor: (theme) => theme.colors.status.pink,
      variant: 'accent',
    },
    {
      key: 'copper',
      label: t('food.newCustomFood.copper'),
      icon: Battery,
      iconColor: (theme) => theme.colors.status.amber,
      variant: 'warning',
    },
    {
      key: 'iron',
      label: t('food.newCustomFood.iron'),
      icon: Battery,
      iconColor: (theme) => theme.colors.status.errorLight,
      variant: 'error',
    },
    {
      key: 'chromium',
      label: t('food.newCustomFood.chromium'),
      icon: Beaker,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'caffeine',
      label: t('food.newCustomFood.caffeine'),
      icon: Zap,
      iconColor: (theme) => theme.colors.status.amber,
      variant: 'warning',
    },
    {
      key: 'cholesterol',
      label: t('food.newCustomFood.cholesterol'),
      icon: Heart,
      iconColor: (theme) => theme.colors.status.errorLight,
      variant: 'error',
    },
    {
      key: 'phosphorus',
      label: t('food.newCustomFood.phosphorus'),
      icon: Battery,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'chloride',
      label: t('food.newCustomFood.chloride'),
      icon: TestTube,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'folate',
      label: t('food.newCustomFood.folate'),
      icon: Pill,
      iconColor: (theme) => theme.colors.accent.primary,
      variant: 'success',
    },
    {
      key: 'biotin',
      label: t('food.newCustomFood.biotin'),
      icon: Stethoscope,
      iconColor: (theme) => theme.colors.status.purpleLight,
      variant: 'accent',
    },
    {
      key: 'sodium',
      label: t('food.newCustomFood.sodium'),
      icon: Battery,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
    {
      key: 'riboflavin',
      label: t('food.newCustomFood.riboflavin'),
      icon: Pill,
      iconColor: (theme) => theme.colors.status.indigo,
      variant: 'info',
    },
    {
      key: 'potassium',
      label: t('food.newCustomFood.potassium'),
      icon: Battery,
      iconColor: (theme) => theme.colors.status.brandPale,
      variant: 'default',
    },
  ];

  return rows.map((row) => ({
    ...row,
    label: t('food.newCustomFood.labelWithUnit', {
      label: row.label,
      unit: unitLabel(t, MICRO_DISPLAY_UNIT[row.key]),
    }),
  }));
}
