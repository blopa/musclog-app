import {
  Activity,
  AlertTriangle,
  AlignHorizontalJustifyStart,
  AlignLeft,
  BrainCircuit,
  Bug,
  Coffee,
  Droplets,
  Dumbbell,
  Leaf,
  Pill,
  Scale,
  ScanLine,
  Wheat,
} from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SectionLabel } from 'platework/src/components/SectionLabel';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import type { ToneName } from 'platework/src/theme/skin';
import { type ComponentType, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';

import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';
import { ManageSupplementsModal } from './ManageSupplementsModal';

type AdvancedSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function AdvancedSettingsModal({ visible, onClose }: AdvancedSettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const {
    anonymousBugReport: debouncedAnonymousBugReport,
    chartTooltipPosition: debouncedChartTooltipPosition,
    showDailyMoodPrompt: debouncedShowDailyMoodPrompt,
    showDailyWaterPrompt: debouncedShowDailyWaterPrompt,
    showDailySupplementPrompt: debouncedShowDailySupplementPrompt,
    alwaysAllowFoodEditing: debouncedAlwaysAllowFoodEditing,
    showFoodWeightUnits: debouncedShowFoodWeightUnits,
    allInOneCamera: debouncedAllInOneCamera,
    showWeightPrediction: debouncedShowWeightPrediction,
    showDietBalance: debouncedShowDietBalance,
    showTrainingBalance: debouncedShowTrainingBalance,
    disableMinimumCalories: debouncedDisableMinimumCalories,
    useBfForCalculations: debouncedUseBfForCalculations,
    includeFiberInCarbs: debouncedIncludeFiberInCarbs,
    intuitiveEatingMode: debouncedIntuitiveEatingMode,
    enableFastedDay: debouncedEnableFastedDay,
    progressionMode: debouncedProgressionMode,
    flushAllPendingChanges,
    handleChange,
  } = useDebouncedSettings(500);

  useEffect(() => {
    if (!visible) {
      inBackground(flushAllPendingChanges(), 'AdvancedSettingsModal.flushAllPendingChanges');
    }
  }, [visible, flushAllPendingChanges]);

  const badge = (
    icon: ComponentType<{ size: number; color: string }>,
    color: string,
    backgroundColor: string,
    tone?: ToneName
  ) => (
    <IconBadge
      icon={icon}
      color={color}
      backgroundColor={backgroundColor}
      size={theme.size['10']}
      iconSize={theme.iconSize.xl}
      radius={theme.borderRadius.sm}
      tone={tone}
    />
  );

  const bugReportItems = [
    {
      key: 'bug-report',
      label: t('settings.advancedSettings.anonymousBugReport'),
      subtitle: t('settings.advancedSettings.anonymousBugReportSubtitle'),
      icon: badge(Bug, theme.colors.status.purple, theme.colors.tint.purple20, 'lilac'),
      value: debouncedAnonymousBugReport,
      onValueChange: handleChange.bind(null, 'anonymousBugReport'),
    },
  ];

  const dailyMoodPromptItems = [
    {
      key: 'daily-mood-prompt',
      label: t('settings.advancedSettings.dailyMoodPrompt'),
      subtitle: t('settings.advancedSettings.dailyMoodPromptSubtitle'),
      icon: badge(Activity, theme.colors.accent.primary, theme.colors.tint.primary20),
      value: debouncedShowDailyMoodPrompt,
      onValueChange: handleChange.bind(null, 'showDailyMoodPrompt'),
    },
    {
      key: 'daily-water-prompt',
      label: t('settings.advancedSettings.dailyWaterPrompt'),
      subtitle: t('settings.advancedSettings.dailyWaterPromptSubtitle'),
      icon: badge(Droplets, theme.colors.status.info, theme.colors.tint.info10, 'cyan'),
      value: debouncedShowDailyWaterPrompt,
      onValueChange: handleChange.bind(null, 'showDailyWaterPrompt'),
    },
    {
      key: 'daily-supplement-prompt',
      label: t('settings.advancedSettings.dailySupplementPrompt'),
      subtitle: t('settings.advancedSettings.dailySupplementPromptSubtitle'),
      icon: badge(Pill, theme.colors.accent.primary, theme.colors.tint.primary20),
      value: debouncedShowDailySupplementPrompt,
      onValueChange: handleChange.bind(null, 'showDailySupplementPrompt'),
    },
  ];

  const behaviorItems = [
    {
      key: 'always-allow-food-editing',
      label: t('settings.advancedSettings.alwaysAllowFoodEditing'),
      subtitle: t('settings.advancedSettings.alwaysAllowFoodEditingSubtitle'),
      icon: badge(AlignLeft, theme.colors.status.amber, theme.colors.tint.amber20, 'yellow'),
      value: debouncedAlwaysAllowFoodEditing,
      onValueChange: handleChange.bind(null, 'alwaysAllowFoodEditing'),
    },
    {
      key: 'show-weight-prediction',
      label: t('settings.advancedSettings.showWeightPrediction'),
      subtitle: t('settings.advancedSettings.showWeightPredictionSubtitle'),
      icon: badge(BrainCircuit, theme.colors.status.info, theme.colors.tint.info10, 'cyan'),
      value: debouncedShowWeightPrediction,
      onValueChange: handleChange.bind(null, 'showWeightPrediction'),
    },
    {
      key: 'show-diet-balance',
      label: t('settings.advancedSettings.showDietBalance'),
      subtitle: t('settings.advancedSettings.showDietBalanceSubtitle'),
      icon: badge(Leaf, theme.colors.accent.primary, theme.colors.tint.primary20),
      value: debouncedShowDietBalance,
      onValueChange: handleChange.bind(null, 'showDietBalance'),
    },
    {
      key: 'show-training-balance',
      label: t('settings.advancedSettings.showTrainingBalance'),
      subtitle: t('settings.advancedSettings.showTrainingBalanceSubtitle'),
      icon: badge(Dumbbell, theme.colors.accent.primary, theme.colors.tint.primary20),
      value: debouncedShowTrainingBalance,
      onValueChange: handleChange.bind(null, 'showTrainingBalance'),
    },
    {
      key: 'intuitive-eating-mode',
      label: t('settings.advancedSettings.intuitiveEatingMode'),
      subtitle: t('settings.advancedSettings.intuitiveEatingModeSubtitle'),
      icon: badge(Coffee, theme.colors.accent.primary, theme.colors.tint.primary20),
      value: debouncedIntuitiveEatingMode,
      onValueChange: handleChange.bind(null, 'intuitiveEatingMode'),
    },
  ];

  const chartTooltipPositionItems = [
    {
      key: 'chart-tooltip-left',
      label: t('settings.advancedSettings.chartTooltipLeft'),
      subtitle: t('settings.advancedSettings.chartTooltipLeftSubtitle'),
      icon: badge(
        AlignHorizontalJustifyStart,
        theme.colors.accent.primary,
        theme.colors.tint.primary20
      ),
      value: debouncedChartTooltipPosition === 'left',
      onValueChange: (v: boolean) => handleChange('chartTooltipPosition', v ? 'left' : 'right'),
    },
  ];

  const [showManageSupplementsModal, setShowManageSupplementsModal] = useState(false);
  const [disableMinimumCaloriesConfirmVisible, setDisableMinimumCaloriesConfirmVisible] =
    useState(false);

  const handleDisableMinimumCaloriesToggle = (value: boolean) => {
    if (value && !debouncedDisableMinimumCalories) {
      setDisableMinimumCaloriesConfirmVisible(true);
      return;
    }

    handleChange('disableMinimumCalories', value);
  };

  const nutritionItems = [
    {
      key: 'all-in-one-camera',
      label: t('settings.advancedSettings.allInOneCamera'),
      subtitle: t('settings.advancedSettings.allInOneCameraSubtitle'),
      icon: badge(ScanLine, theme.colors.accent.primary, theme.colors.tint.primary20),
      value: debouncedAllInOneCamera,
      onValueChange: handleChange.bind(null, 'allInOneCamera'),
    },
    {
      key: 'show-food-weight-units',
      label: t('settings.advancedSettings.showFoodWeightUnits'),
      subtitle: t('settings.advancedSettings.showFoodWeightUnitsSubtitle'),
      icon: badge(Scale, theme.colors.accent.primary, theme.colors.tint.primary20),
      value: debouncedShowFoodWeightUnits,
      onValueChange: handleChange.bind(null, 'showFoodWeightUnits'),
    },
    {
      key: 'disable-minimum-calories',
      label: t('settings.advancedSettings.disableMinimumCalories'),
      subtitle: t('settings.advancedSettings.disableMinimumCaloriesSubtitle'),
      icon: badge(
        AlertTriangle,
        theme.colors.status.warning,
        theme.colors.tint.warning10,
        'orange'
      ),
      value: debouncedDisableMinimumCalories,
      onValueChange: handleDisableMinimumCaloriesToggle,
    },
    {
      key: 'use-bf-for-calculations',
      label: t('settings.advancedSettings.useBfForCalculations'),
      subtitle: t('settings.advancedSettings.useBfForCalculationsSubtitle'),
      icon: badge(Activity, theme.colors.accent.primary, theme.colors.tint.primary20),
      value: debouncedUseBfForCalculations,
      onValueChange: handleChange.bind(null, 'useBfForCalculations'),
    },
    {
      key: 'include-fiber-in-carbs',
      label: t('settings.advancedSettings.includeFiberInCarbs'),
      subtitle: t('settings.advancedSettings.includeFiberInCarbsSubtitle'),
      icon: badge(Wheat, theme.colors.status.amber, theme.colors.tint.amber20, 'yellow'),
      value: debouncedIncludeFiberInCarbs,
      onValueChange: handleChange.bind(null, 'includeFiberInCarbs'),
    },
    {
      key: 'enable-fasted-day',
      label: t('settings.advancedSettings.enableFastedDay'),
      subtitle: t('settings.advancedSettings.enableFastedDaySubtitle'),
      icon: badge(Coffee, theme.colors.accent.primary, theme.colors.tint.primary20),
      value: debouncedEnableFastedDay,
      onValueChange: handleChange.bind(null, 'enableFastedDay'),
    },
  ];

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('settings.appBehaviorSettings.title')}
    >
      <View className="gap-6 px-4 py-6" style={{ minHeight: '100%' }}>
        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.advancedSettings.reminders')}
          </SectionLabel>
          <ToggleInput items={dailyMoodPromptItems} />
          <ListGroup>
            <SettingsCard
              icon={<Pill size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
              title={t('settings.advancedSettings.manageSupplements')}
              subtitle={t('settings.advancedSettings.manageSupplementsSubtitle')}
              onPress={() => setShowManageSupplementsModal(true)}
            />
          </ListGroup>
        </View>

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.advancedSettings.privacyDiagnostics')}
          </SectionLabel>
          <ToggleInput items={bugReportItems} />
          <View className="mt-4" />
          <ToggleInput items={behaviorItems} />
        </View>

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.advancedSettings.workouts')}
          </SectionLabel>
          <ToggleInput
            items={[
              {
                key: 'progression-mode-weight-first',
                label: t('settings.advancedSettings.progressionModeWeightFirst'),
                subtitle: t('settings.advancedSettings.progressionModeWeightFirstSubtitle'),
                icon: badge(Dumbbell, theme.colors.accent.primary, theme.colors.tint.primary20),
                value: debouncedProgressionMode === 'weight_first',
                onValueChange: (v: boolean) =>
                  handleChange('progressionMode', v ? 'weight_first' : 'reps_first'),
              },
            ]}
          />
        </View>

        <View>
          <SectionLabel className="mb-2 px-1">{t('settings.advancedSettings.charts')}</SectionLabel>
          <ToggleInput items={chartTooltipPositionItems} />
        </View>

        <View>
          <SectionLabel className="mb-2 px-1">
            {t('settings.advancedSettings.nutrition')}
          </SectionLabel>
          <ToggleInput items={nutritionItems} />
        </View>

        <ManageSupplementsModal
          visible={showManageSupplementsModal}
          onClose={() => setShowManageSupplementsModal(false)}
        />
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
      </View>
    </FullScreenModal>
  );
}
