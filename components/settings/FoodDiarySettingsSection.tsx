import {
  BarChart3,
  Beef,
  Clock,
  Droplets,
  EyeOff,
  Leaf,
  Rows3,
  Wheat,
  Wine,
} from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ListGroup } from 'platework/src/components/ListGroup';
import { OptionsMultiSelector } from 'platework/src/components/OptionsMultiSelector/OptionsMultiSelector';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { FoodQuickActionsPicker } from '@/components/settings/FoodQuickActionsPicker';
import { SETTINGS } from '@/constants/settingDefinitions';
import { FOOD_DIARY_GROUPING_OPTIONS, type FoodDiaryGrouping } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';
import {
  binaryToSelectedMacros,
  NUTRITION_DISPLAY_MACROS,
  type NutritionDisplayMacro,
  selectedMacrosToBinary,
} from '@/utils/nutritionDisplay';

const MACRO_KEYS = NUTRITION_DISPLAY_MACROS;
type MacroKey = NutritionDisplayMacro;

const MACRO_ICON: Record<MacroKey, typeof Wheat> = {
  carbs: Wheat,
  protein: Beef,
  fats: Droplets,
  fiber: Leaf,
  alcohol: Wine,
};

const FOOD_DIARY_GROUPING_CHOICES: Record<
  FoodDiaryGrouping,
  { icon: typeof Clock; labelKey: string; descriptionKey: string }
> = {
  categories: {
    icon: Rows3,
    labelKey: 'settings.foodDiary.grouping.options.categories.label',
    descriptionKey: 'settings.foodDiary.grouping.options.categories.description',
  },
  time: {
    icon: Clock,
    labelKey: 'settings.foodDiary.grouping.options.time.label',
    descriptionKey: 'settings.foodDiary.grouping.options.time.description',
  },
};

export function FoodDiarySettingsSection({ visible }: { visible: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { foodDiaryCompact, foodDiaryGrouping, intuitiveEatingMode } = useSettings();

  const [macrosPopupVisible, setMacrosPopupVisible] = useState(false);
  const [selectedMacros, setSelectedMacros] = useState<MacroKey[]>([...MACRO_KEYS]);
  const [foodGroupingPopupVisible, setFoodGroupingPopupVisible] = useState(false);

  useEffect(() => {
    if (!visible) {
      return;
    }

    inBackground(
      SettingsService.getNutritionDisplay().then((binary) => {
        setSelectedMacros(binaryToSelectedMacros(binary));
      }),
      'FoodDiarySettingsSection.SettingsService.getNutritionDisplay'
    );
  }, [visible]);

  const foodGrouping = FOOD_DIARY_GROUPING_CHOICES[foodDiaryGrouping];

  const handleFoodGroupingChange = async (grouping: FoodDiaryGrouping) => {
    setFoodGroupingPopupVisible(false);
    await SettingsService.set(SETTINGS.foodDiaryGrouping, grouping);
  };

  const handleMacrosChange = async (ids: MacroKey[]) => {
    setSelectedMacros(ids);
    await SettingsService.setNutritionDisplay(selectedMacrosToBinary(ids));
  };

  const macroSummaryLabel = (): string => {
    if (selectedMacros.length === MACRO_KEYS.length) {
      return t('settings.nutritionDisplay.allSelected');
    }

    return t('settings.nutritionDisplay.selected', { count: selectedMacros.length });
  };

  return (
    <View>
      <SectionLabel className="mb-2 px-1">{t('settings.foodDiary.sectionTitle')}</SectionLabel>
      <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
        {t('settings.foodDiary.sectionSubtitle')}
      </Text>
      <ListGroup>
        <SettingsCard
          icon={<foodGrouping.icon size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
          title={t('settings.foodDiary.grouping.popupTitle')}
          subtitle={t(foodGrouping.labelKey)}
          onPress={() => setFoodGroupingPopupVisible(true)}
        />
        <SettingsCard
          icon={<BarChart3 size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
          title={t('settings.nutritionDisplay.popupTitle')}
          subtitle={macroSummaryLabel()}
          onPress={() => setMacrosPopupVisible(true)}
        />
      </ListGroup>
      <View className="mt-4">
        <ToggleInput
          items={[
            {
              key: 'food_diary_compact',
              label: t('settings.foodDiary.compact.title'),
              subtitle: t('settings.foodDiary.compact.description'),
              icon: (
                <IconBadge
                  icon={Rows3}
                  color={theme.colors.accent.primary}
                  backgroundColor={theme.colors.tint.primary20}
                />
              ),
              value: foodDiaryCompact,
              onValueChange: (v: boolean) => void SettingsService.set(SETTINGS.foodDiaryCompact, v),
            },
            {
              key: 'intuitive-eating-mode',
              label: t('settings.advancedSettings.intuitiveEatingMode'),
              subtitle: t('settings.advancedSettings.intuitiveEatingModeSubtitle'),
              icon: (
                <IconBadge
                  icon={EyeOff}
                  color={theme.colors.accent.primary}
                  backgroundColor={theme.colors.tint.primary20}
                />
              ),
              value: intuitiveEatingMode,
              onValueChange: (v: boolean) =>
                void SettingsService.set(SETTINGS.intuitiveEatingMode, v),
            },
          ]}
        />
      </View>
      <View className="mt-4">
        <Text className="mb-1 px-1 text-sm font-medium text-text-primary">
          {t('settings.foodDiary.quickActions.title')}
        </Text>
        <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
          {t('settings.foodDiary.quickActions.description')}
        </Text>
        <View className="gap-2">
          <FoodQuickActionsPicker visible={visible} />
        </View>
      </View>
      {/* eslint-disable local/no-sibling-modals -- only one opens at a time, under the settings modal that hosts this section */}
      <BottomPopUpMenu
        visible={foodGroupingPopupVisible}
        onClose={() => setFoodGroupingPopupVisible(false)}
        title={t('settings.foodDiary.grouping.popupTitle')}
        subtitle={t('settings.foodDiary.grouping.popupSubtitle')}
        items={FOOD_DIARY_GROUPING_OPTIONS.map((grouping) => ({
          icon: FOOD_DIARY_GROUPING_CHOICES[grouping].icon,
          selected: grouping === foodDiaryGrouping,
          title: t(FOOD_DIARY_GROUPING_CHOICES[grouping].labelKey),
          description: t(FOOD_DIARY_GROUPING_CHOICES[grouping].descriptionKey),
          onPress: () => handleFoodGroupingChange(grouping),
        }))}
      />
      <BottomPopUp
        visible={macrosPopupVisible}
        onClose={() => setMacrosPopupVisible(false)}
        title={t('settings.nutritionDisplay.popupTitle')}
        subtitle={t('settings.nutritionDisplay.popupSubtitle')}
      >
        <OptionsMultiSelector
          title=""
          hasGroups={false}
          options={MACRO_KEYS.map((key) => ({
            id: key,
            label: t(`settings.nutritionDisplay.${key}`),
            description: '',
            icon: MACRO_ICON[key],
            iconColor: theme.colors.accent.primary,
            iconBgColor: theme.colors.background.tint,
          }))}
          selectedIds={selectedMacros}
          onChange={(ids) => handleMacrosChange(ids as MacroKey[])}
        />
      </BottomPopUp>
      {/* eslint-enable local/no-sibling-modals */}
    </View>
  );
}
