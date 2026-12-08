import { useTranslation } from 'react-i18next';
import { Linking, Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

const CREDITS: Record<string, { textKey: string; url: string | null }> = {
  openfood: {
    textKey: 'foodSearch.credit.openFoodFacts',
    url: 'https://world.openfoodfacts.org/terms-of-use',
  },
  usda: { textKey: 'foodSearch.credit.usda', url: 'https://fdc.nal.usda.gov/' },
  musclog: { textKey: 'foodSearch.credit.musclog', url: null },
  cnf: {
    textKey: 'foodSearch.credit.cnf',
    url: 'https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109',
  },
};

export function FoodSourceCredit({ source }: { source: string | null | undefined }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const credit = source ? CREDITS[source] : undefined;

  if (!credit) {
    return null;
  }

  const { url } = credit;

  return (
    <Text
      accessibilityRole={url ? 'link' : undefined}
      onPress={url ? () => void Linking.openURL(url).catch(() => undefined) : undefined}
      className="px-1 pt-2"
      style={{ color: theme.colors.text.tertiary, fontSize: theme.typography.fontSize.xs }}
    >
      {t(credit.textKey)}
    </Text>
  );
}
