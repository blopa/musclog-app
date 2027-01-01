import { SectionLabel } from 'platework/src/components/SectionLabel';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { CnfDatasetControls } from '@/components/settings/CnfDatasetControls';
import {
  type FoodSearchSource,
  isFoodSourceEnabled,
  setFoodSourceEnabled,
} from '@/constants/settings';
import { useStorageSizeFormatter } from '@/hooks/useStorageSizeFormatter';
import { CNF_DATASET } from '@/utils/cnf/cnfDataset';

type FoodSearchSourcesSectionProps = {
  selected: FoodSearchSource;
  onChange: (next: FoodSearchSource) => void;
};

export function FoodSearchSourcesSection({ selected, onChange }: FoodSearchSourcesSectionProps) {
  const { t } = useTranslation();
  const hasUsdaApiKey = !!process.env.EXPO_PUBLIC_USDA_API_KEY;
  const formatStorageSize = useStorageSizeFormatter();

  const foodSourceItems = [
    {
      key: 'openfood',
      label: t('settings.basicSettings.foodSearchOpenFoodFacts'),
      subtitle: t('settings.basicSettings.foodSearchOpenFoodFactsDescription'),
      value: isFoodSourceEnabled(selected, 'openfood'),
      onValueChange: (value: boolean) =>
        onChange(setFoodSourceEnabled(selected, 'openfood', value)),
    },
    {
      key: 'usda',
      label: t('settings.basicSettings.foodSearchUSDA'),
      subtitle: t(
        hasUsdaApiKey
          ? 'settings.basicSettings.foodSearchUSDADescription'
          : 'settings.basicSettings.foodSearchUSDAKeyRequired'
      ),
      value: hasUsdaApiKey && isFoodSourceEnabled(selected, 'usda'),
      disabled: !hasUsdaApiKey,
      onValueChange: (value: boolean) => onChange(setFoodSourceEnabled(selected, 'usda', value)),
    },
    {
      key: 'musclog',
      label: t('settings.basicSettings.foodSearchMusclog'),
      subtitle: t('settings.basicSettings.foodSearchMusclogDescription'),
      value: isFoodSourceEnabled(selected, 'musclog'),
      onValueChange: (value: boolean) => onChange(setFoodSourceEnabled(selected, 'musclog', value)),
    },
    {
      key: 'cnf',
      label: t('settings.basicSettings.foodSearchCnf'),
      subtitle: t('settings.basicSettings.foodSearchCnfDescription', {
        size: formatStorageSize(CNF_DATASET.bytes),
      }),
      value: isFoodSourceEnabled(selected, 'cnf'),
      onValueChange: (value: boolean) => onChange(setFoodSourceEnabled(selected, 'cnf', value)),
    },
  ];

  return (
    <View>
      <SectionLabel className="mb-2 px-1">
        {t('settings.basicSettings.foodSearchSource')}
      </SectionLabel>
      <Text className="mb-3 px-1 text-sm text-text-secondary">
        {t('settings.basicSettings.foodSearchLocalAlways')}
      </Text>
      <ToggleInput items={foodSourceItems} />
      {isFoodSourceEnabled(selected, 'cnf') ? <CnfDatasetControls /> : null}
    </View>
  );
}
