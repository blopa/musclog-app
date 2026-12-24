import { useTranslation } from 'react-i18next';

import { getMealTypeTabs } from '@/components/nutrition/mealTypeOptions';
import { ScrollableChipRow } from '@/components/ScrollableChipRow';
import type { MealType } from '@/database/models';

type MealTypeChipRowProps<Extra extends string> = {
  value: MealType | NoInfer<Extra>;
  onChange: (value: MealType | NoInfer<Extra>) => void;
  leadingTab?: { id: Extra; label: string };
};

export function MealTypeChipRow<Extra extends string = never>({
  value,
  onChange,
  leadingTab,
}: MealTypeChipRowProps<Extra>) {
  const { t } = useTranslation();
  const mealTabs = getMealTypeTabs(t);

  return (
    <ScrollableChipRow<MealType | Extra>
      tabs={leadingTab ? [leadingTab, ...mealTabs] : mealTabs}
      activeTab={value}
      onTabChange={onChange}
      role="radio"
      showContainer={false}
      revealActiveTab
      platedInactiveOutline
      scrollViewContentContainerStyle={{}}
    />
  );
}
