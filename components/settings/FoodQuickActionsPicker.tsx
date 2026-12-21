import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { FOOD_QUICK_ACTION_OPTIONS } from '@/components/nutrition/foodQuickActionOptions';
import { PickerButton } from '@/components/theme/PickerButton';
import { SETTINGS } from '@/constants/settingDefinitions';
import {
  FOOD_QUICK_ACTIONS,
  type FoodQuickAction,
  parseFoodQuickActions,
  selectFoodQuickAction,
  serializeFoodQuickActions,
} from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { handleError } from '@/utils/handleError';

export function FoodQuickActionsPicker({ visible }: { visible: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { foodQuickActions } = useSettings();
  const [activeSlot, setActiveSlot] = useSubModalState<number | null>(visible, null);
  const selectedActions = parseFoodQuickActions(foodQuickActions);
  const popupVisible = visible && activeSlot !== null;

  const save = async (choice: FoodQuickAction, index: number) => {
    setActiveSlot(null);
    const setting = SETTINGS.foodQuickActions;
    try {
      await SettingsService.updateSettingValues(async () => {
        const current = parseFoodQuickActions(await SettingsService.get(setting));
        const updated = selectFoodQuickAction(current, index, choice);
        return [
          { type: setting.type, value: setting.serialize(serializeFoodQuickActions(updated)) },
        ];
      });
    } catch (error) {
      handleError(error, 'FoodQuickActionsPicker.save');
    }
  };

  return (
    <>
      {selectedActions.map((action, index) => {
        const option = FOOD_QUICK_ACTION_OPTIONS[action];
        const Icon = option.icon;
        return (
          <View key={index}>
            <Text className="mb-1.5 ml-1 text-sm font-medium text-text-secondary">
              {t('settings.foodDiary.quickActions.slot', { number: index + 1 })}
            </Text>
            <PickerButton
              icon={<Icon size={theme.iconSize.md} color={theme.colors.accent.primary} />}
              label={t(option.buttonLabelKey ?? option.titleKey)}
              onPress={() => setActiveSlot(index)}
            />
          </View>
        );
      })}
      <BottomPopUpMenu
        visible={popupVisible}
        onClose={() => setActiveSlot(null)}
        title={
          activeSlot === null
            ? ''
            : t('settings.foodDiary.quickActions.slot', { number: activeSlot + 1 })
        }
        subtitle={t('settings.foodDiary.quickActions.description')}
        items={
          activeSlot === null
            ? []
            : FOOD_QUICK_ACTIONS.map((action) => {
                const option = FOOD_QUICK_ACTION_OPTIONS[action];
                return {
                  icon: option.icon,
                  title: t(option.titleKey),
                  description: option.descriptionKey ? t(option.descriptionKey) : undefined,
                  selected: selectedActions[activeSlot] === action,
                  onPress: () => void save(action, activeSlot),
                };
              })
        }
      />
    </>
  );
}
