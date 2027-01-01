import {
  Activity,
  AlertTriangle,
  AlignLeft,
  Coffee,
  Scale,
  ScanLine,
  ScanText,
  Wheat,
} from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodDiarySettingsSection } from '@/components/settings/FoodDiarySettingsSection';
import { FoodSearchSourcesSection } from '@/components/settings/FoodSearchSourcesSection';
import {
  AI_MEAL_CAMERA_FLOWS,
  type AiMealCameraFlow,
  DEFAULT_FOOD_SEARCH_SOURCE,
} from '@/constants/settings';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { isTextReaderDownloadable } from '@/services/textReader';
import { inBackground } from '@/utils/inBackground';

import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';
import { TextReaderSettingsModal } from './TextReaderSettingsModal';

const AI_MEAL_CAMERA_FLOW_KEYS: Record<AiMealCameraFlow, { label: string; hint: string }> = {
  detailed: {
    label: 'settings.aiSettings.mealCameraFlow.detailed',
    hint: 'settings.aiSettings.mealCameraFlow.detailedHint',
  },
  quick: {
    label: 'settings.aiSettings.mealCameraFlow.quick',
    hint: 'settings.aiSettings.mealCameraFlow.quickHint',
  },
};

type NutritionSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function NutritionSettingsModal({ visible, onClose }: NutritionSettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const {
    alwaysAllowFoodEditing,
    showFoodWeightUnits,
    allInOneCamera,
    aiMealCameraFlow,
    disableMinimumCalories,
    useBfForCalculations,
    includeFiberInCarbs,
    enableFastedDay,
    foodSearchSource,
    flushAllPendingChanges,
    handleChange,
  } = useDebouncedSettings(500);

  useEffect(() => {
    if (!visible) {
      inBackground(flushAllPendingChanges(), 'NutritionSettingsModal.flushAllPendingChanges');
    }
  }, [visible, flushAllPendingChanges]);

  const [isTextReaderVisible, setIsTextReaderVisible] = useSubModalVisibility(visible);
  const [disableMinimumCaloriesConfirmVisible, setDisableMinimumCaloriesConfirmVisible] =
    useState(false);

  const handleDisableMinimumCaloriesToggle = (value: boolean) => {
    if (value && !disableMinimumCalories) {
      setDisableMinimumCaloriesConfirmVisible(true);
      return;
    }

    handleChange('disableMinimumCalories', value);
  };

  const loggingItems = [
    {
      key: 'show-food-weight-units',
      label: t('settings.advancedSettings.showFoodWeightUnits'),
      subtitle: t('settings.advancedSettings.showFoodWeightUnitsSubtitle'),
      icon: (
        <IconBadge
          icon={Scale}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary20}
        />
      ),
      value: showFoodWeightUnits,
      onValueChange: handleChange.bind(null, 'showFoodWeightUnits'),
    },
    {
      key: 'include-fiber-in-carbs',
      label: t('settings.advancedSettings.includeFiberInCarbs'),
      subtitle: t('settings.advancedSettings.includeFiberInCarbsSubtitle'),
      icon: (
        <IconBadge
          icon={Wheat}
          color={theme.colors.status.amber}
          backgroundColor={theme.colors.tint.amber20}
          tone="yellow"
        />
      ),
      value: includeFiberInCarbs,
      onValueChange: handleChange.bind(null, 'includeFiberInCarbs'),
    },
    {
      key: 'always-allow-food-editing',
      label: t('settings.advancedSettings.alwaysAllowFoodEditing'),
      subtitle: t('settings.advancedSettings.alwaysAllowFoodEditingSubtitle'),
      icon: (
        <IconBadge
          icon={AlignLeft}
          color={theme.colors.status.amber}
          backgroundColor={theme.colors.tint.amber20}
          tone="yellow"
        />
      ),
      value: alwaysAllowFoodEditing,
      onValueChange: handleChange.bind(null, 'alwaysAllowFoodEditing'),
    },
    {
      key: 'enable-fasted-day',
      label: t('settings.advancedSettings.enableFastedDay'),
      subtitle: t('settings.advancedSettings.enableFastedDaySubtitle'),
      icon: (
        <IconBadge
          icon={Coffee}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary20}
        />
      ),
      value: enableFastedDay,
      onValueChange: handleChange.bind(null, 'enableFastedDay'),
    },
  ];

  const cameraItems = [
    {
      key: 'all-in-one-camera',
      label: t('settings.advancedSettings.allInOneCamera'),
      subtitle: t('settings.advancedSettings.allInOneCameraSubtitle'),
      icon: (
        <IconBadge
          icon={ScanLine}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary20}
        />
      ),
      value: allInOneCamera,
      onValueChange: handleChange.bind(null, 'allInOneCamera'),
    },
  ];

  const targetItems = [
    {
      key: 'use-bf-for-calculations',
      label: t('settings.advancedSettings.useBfForCalculations'),
      subtitle: t('settings.advancedSettings.useBfForCalculationsSubtitle'),
      icon: (
        <IconBadge
          icon={Activity}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary20}
        />
      ),
      value: useBfForCalculations,
      onValueChange: handleChange.bind(null, 'useBfForCalculations'),
    },
    {
      key: 'disable-minimum-calories',
      label: t('settings.advancedSettings.disableMinimumCalories'),
      subtitle: t('settings.advancedSettings.disableMinimumCaloriesSubtitle'),
      icon: (
        <IconBadge
          icon={AlertTriangle}
          color={theme.colors.status.warning}
          backgroundColor={theme.colors.tint.warning10}
          tone="orange"
        />
      ),
      value: disableMinimumCalories,
      onValueChange: handleDisableMinimumCaloriesToggle,
    },
  ];

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('settings.nutritionSettings.title')}
    >
      <View className="gap-8 px-4 py-6" style={{ minHeight: '100%' }}>
        <FoodDiarySettingsSection visible={visible} />

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.nutritionSettings.logging')}
          </SectionLabel>
          <ToggleInput items={loggingItems} />
        </View>

        <FoodSearchSourcesSection
          selected={foodSearchSource ?? DEFAULT_FOOD_SEARCH_SOURCE}
          onChange={(next) => handleChange('foodSearchSource', next)}
        />

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.nutritionSettings.camera')}
          </SectionLabel>
          <ToggleInput items={cameraItems} />
          <View className="mt-4 gap-2 px-1">
            <Text className="text-sm font-semibold" style={{ color: theme.colors.text.primary }}>
              {t('settings.aiSettings.mealCameraFlow.title')}
            </Text>
            <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
              {t('settings.aiSettings.mealCameraFlow.description')}
            </Text>
            <SegmentedControl
              variant="pill"
              fullWidth
              value={aiMealCameraFlow}
              onValueChange={(value) => handleChange('aiMealCameraFlow', value as AiMealCameraFlow)}
              options={AI_MEAL_CAMERA_FLOWS.map((flow) => ({
                value: flow,
                label: t(AI_MEAL_CAMERA_FLOW_KEYS[flow].label),
              }))}
            />
            <Text className="text-sm" style={{ color: theme.colors.text.secondary }}>
              {t(AI_MEAL_CAMERA_FLOW_KEYS[aiMealCameraFlow].hint)}
            </Text>
          </View>
          {isTextReaderDownloadable ? (
            <View className="mt-4">
              <ListGroup>
                <SettingsCard
                  icon={<ScanText size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
                  title={t('textReader.settings.title')}
                  subtitle={t('textReader.settings.subtitle')}
                  onPress={() => setIsTextReaderVisible(true)}
                />
              </ListGroup>
            </View>
          ) : null}
        </View>

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.nutritionSettings.targets')}
          </SectionLabel>
          <ToggleInput items={targetItems} />
        </View>
      </View>
      {isTextReaderDownloadable ? (
        <TextReaderSettingsModal
          visible={isTextReaderVisible}
          onClose={() => setIsTextReaderVisible(false)}
        />
      ) : null}
      <ConfirmationModal
        visible={disableMinimumCaloriesConfirmVisible}
        onClose={() => setDisableMinimumCaloriesConfirmVisible(false)}
        onConfirm={() => handleChange('disableMinimumCalories', true)}
        title={t('settings.advancedSettings.disableMinimumCaloriesConfirmTitle')}
        message={t('settings.advancedSettings.disableMinimumCaloriesConfirmMessage')}
        warning={t('settings.advancedSettings.disableMinimumCaloriesWarning')}
        confirmLabel={t('settings.advancedSettings.disableMinimumCaloriesConfirmButton')}
        variant="destructive"
      />
    </FullScreenModal>
  );
}
