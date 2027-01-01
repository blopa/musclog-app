import {
  Activity,
  Columns2,
  Droplets,
  Dumbbell,
  EyeOff,
  Flame,
  Footprints,
  Gauge,
  LayoutGrid,
  Pill,
  Rows2,
  Rows3,
  Utensils,
} from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import {
  HOME_ACTIONS,
  homeActionListLabel,
  reconcileHomeActions,
} from '@/components/home/homeActions';
import { HomeActionsPicker } from '@/components/home/HomeActionsPicker';
import { ManageSupplementsModal } from '@/components/modals/ManageSupplementsModal';
import { type ChoiceCopy, ChoiceSetting } from '@/components/settings/ChoiceSetting';
import {
  type HomeActionKey,
  MAX_HOME_ACTIONS,
  MIN_HOME_ACTIONS,
  parseHomeActions,
} from '@/constants/homeActions';
import { SETTINGS } from '@/constants/settingDefinitions';
import {
  HOME_BALANCE_SCORES_OPTIONS,
  HOME_HEATMAP_LAYOUT_OPTIONS,
  HOME_HEATMAPS_OPTIONS,
  type HomeBalanceScores,
  type HomeHeatmapLayout,
  type HomeHeatmaps,
  type HomeSummaryCard,
} from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { useAvailableHomeActions } from '@/hooks/useAvailableHomeActions';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';

const HOME_SUMMARY_CARD_OPTIONS = ['daily_summary', 'weekly_streak'] as const;

const HOME_SUMMARY_CARD_CHOICES: Record<HomeSummaryCard, ChoiceCopy> = {
  daily_summary: {
    icon: LayoutGrid,
    labelKey: 'settings.homeSummaryCard.options.daily_summary.label',
    descriptionKey: 'settings.homeSummaryCard.options.daily_summary.description',
  },
  weekly_streak: {
    icon: Flame,
    labelKey: 'settings.homeSummaryCard.options.weekly_streak.label',
    descriptionKey: 'settings.homeSummaryCard.options.weekly_streak.description',
  },
};

const HOME_HEATMAPS_CHOICES: Record<HomeHeatmaps, ChoiceCopy> = {
  none: {
    icon: EyeOff,
    labelKey: 'settings.homeHeatmaps.options.none.label',
    descriptionKey: 'settings.homeHeatmaps.options.none.description',
  },
  workouts: {
    icon: Dumbbell,
    labelKey: 'settings.homeHeatmaps.options.workouts.label',
    descriptionKey: 'settings.homeHeatmaps.options.workouts.description',
  },
  nutrition: {
    icon: Utensils,
    labelKey: 'settings.homeHeatmaps.options.nutrition.label',
    descriptionKey: 'settings.homeHeatmaps.options.nutrition.description',
  },
  both: {
    icon: LayoutGrid,
    labelKey: 'settings.homeHeatmaps.options.both.label',
    descriptionKey: 'settings.homeHeatmaps.options.both.description',
  },
};

const HOME_HEATMAP_LAYOUT_CHOICES: Record<HomeHeatmapLayout, ChoiceCopy> = {
  full: {
    icon: Rows2,
    labelKey: 'settings.homeHeatmaps.layout.options.full.label',
    descriptionKey: 'settings.homeHeatmaps.layout.options.full.description',
  },
  side_by_side: {
    icon: Columns2,
    labelKey: 'settings.homeHeatmaps.layout.options.side_by_side.label',
    descriptionKey: 'settings.homeHeatmaps.layout.options.side_by_side.description',
  },
  compact: {
    icon: Rows3,
    labelKey: 'settings.homeHeatmaps.layout.options.compact.label',
    descriptionKey: 'settings.homeHeatmaps.layout.options.compact.description',
  },
};

const HOME_BALANCE_SCORES_CHOICES: Record<HomeBalanceScores, ChoiceCopy> = {
  none: {
    icon: EyeOff,
    labelKey: 'settings.homeBalanceScores.options.none.label',
    descriptionKey: 'settings.homeBalanceScores.options.none.description',
  },
  training: {
    icon: Dumbbell,
    labelKey: 'settings.homeBalanceScores.options.training.label',
    descriptionKey: 'settings.homeBalanceScores.options.training.description',
  },
  diet: {
    icon: Utensils,
    labelKey: 'settings.homeBalanceScores.options.diet.label',
    descriptionKey: 'settings.homeBalanceScores.options.diet.description',
  },
  both: {
    icon: Gauge,
    labelKey: 'settings.homeBalanceScores.options.both.label',
    descriptionKey: 'settings.homeBalanceScores.options.both.description',
  },
};

export function HomeSettingsSection({ visible }: { visible: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const {
    trackingFocus,
    showHomeSteps,
    homeHeatmaps,
    homeHeatmapLayout,
    homeBalanceScores,
    showDailyMoodPrompt,
    showDailyWaterPrompt,
    showDailySupplementPrompt,
  } = useSettings();

  const [homeSummaryCard, setHomeSummaryCard] = useState<HomeSummaryCard>('daily_summary');
  const [homeActionsPopupVisible, setHomeActionsPopupVisible] = useState(false);
  const [selectedHomeActions, setSelectedHomeActions] = useState<readonly HomeActionKey[]>([]);
  const [isSupplementsVisible, setIsSupplementsVisible] = useSubModalVisibility(visible);

  const availableHomeActions = useAvailableHomeActions();
  const currentAvailableHomeActions = useEffectEvent(() => availableHomeActions);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const available = currentAvailableHomeActions();
    inBackground(
      SettingsService.getHomeSummaryCard().then(setHomeSummaryCard),
      'HomeSettingsSection.SettingsService.getHomeSummaryCard'
    );
    inBackground(
      SettingsService.getHomeActions().then((raw) => {
        setSelectedHomeActions(
          reconcileHomeActions(parseHomeActions(raw), available, trackingFocus)
        );
      }),
      'HomeSettingsSection.SettingsService.getHomeActions'
    );
  }, [visible, trackingFocus]);

  const handleHomeSummaryCardChange = (card: HomeSummaryCard) => {
    setHomeSummaryCard(card);
    void SettingsService.setHomeSummaryCard(card);
  };

  const effectiveHeatmapLayout: HomeHeatmapLayout =
    homeHeatmapLayout === 'side_by_side' && homeHeatmaps !== 'both' ? 'full' : homeHeatmapLayout;
  const heatmapLayouts = HOME_HEATMAP_LAYOUT_OPTIONS.filter(
    (layout) => layout !== 'side_by_side' || homeHeatmaps === 'both'
  );

  const handleHomeActionsChange = async (keys: readonly HomeActionKey[]) => {
    if (keys === selectedHomeActions) {
      return;
    }

    setSelectedHomeActions(keys);
    await SettingsService.setHomeActions(keys);
  };

  const homeActionsSummary = (): string => {
    if (selectedHomeActions.length === 0) {
      return t('settings.homeActions.editActions');
    }

    return selectedHomeActions
      .map((key) => homeActionListLabel(t(HOME_ACTIONS[key].labelKey)))
      .join(', ');
  };

  const toggleItems = [
    {
      key: 'show_home_steps',
      label: t('settings.homeDailyStats.showHomeSteps.title'),
      subtitle: t('settings.homeDailyStats.showHomeSteps.description'),
      icon: (
        <IconBadge
          icon={Footprints}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary20}
        />
      ),
      value: showHomeSteps,
      onValueChange: (v: boolean) => void SettingsService.set(SETTINGS.showHomeSteps, v),
    },
    {
      key: 'daily-mood-prompt',
      label: t('settings.advancedSettings.dailyMoodPrompt'),
      subtitle: t('settings.advancedSettings.dailyMoodPromptSubtitle'),
      icon: (
        <IconBadge
          icon={Activity}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary20}
        />
      ),
      value: showDailyMoodPrompt,
      onValueChange: (v: boolean) => void SettingsService.set(SETTINGS.showDailyMoodPrompt, v),
    },
    {
      key: 'daily-water-prompt',
      label: t('settings.advancedSettings.dailyWaterPrompt'),
      subtitle: t('settings.advancedSettings.dailyWaterPromptSubtitle'),
      icon: (
        <IconBadge
          icon={Droplets}
          color={theme.colors.status.info}
          backgroundColor={theme.colors.tint.info10}
          tone="cyan"
        />
      ),
      value: showDailyWaterPrompt,
      onValueChange: (v: boolean) => void SettingsService.set(SETTINGS.showDailyWaterPrompt, v),
    },
    {
      key: 'daily-supplement-prompt',
      label: t('settings.advancedSettings.dailySupplementPrompt'),
      subtitle: t('settings.advancedSettings.dailySupplementPromptSubtitle'),
      icon: (
        <IconBadge
          icon={Pill}
          color={theme.colors.accent.primary}
          backgroundColor={theme.colors.tint.primary20}
        />
      ),
      value: showDailySupplementPrompt,
      onValueChange: (v: boolean) =>
        void SettingsService.set(SETTINGS.showDailySupplementPrompt, v),
    },
  ];

  return (
    <View>
      <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
        {t('settings.visualSettings.homeTitle')}
      </Text>
      <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
        {t('settings.visualSettings.homeSubtitle')}
      </Text>
      <ListGroup>
        <SettingsCard
          icon={<LayoutGrid size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
          title={t('settings.homeActions.popupTitle')}
          subtitle={homeActionsSummary()}
          onPress={() => setHomeActionsPopupVisible(true)}
        />
        {trackingFocus === 'both' ? (
          <ChoiceSetting
            title={t('settings.homeSummaryCard.popupTitle')}
            popupSubtitle={t('settings.homeSummaryCard.popupSubtitle')}
            value={homeSummaryCard}
            options={HOME_SUMMARY_CARD_OPTIONS}
            choices={HOME_SUMMARY_CARD_CHOICES}
            onChange={handleHomeSummaryCardChange}
          />
        ) : null}
        <ChoiceSetting
          title={t('settings.homeHeatmaps.popupTitle')}
          popupSubtitle={t('settings.homeHeatmaps.popupSubtitle')}
          value={homeHeatmaps}
          options={HOME_HEATMAPS_OPTIONS}
          choices={HOME_HEATMAPS_CHOICES}
          onChange={(choice) => void SettingsService.set(SETTINGS.homeHeatmaps, choice)}
        />
        {homeHeatmaps !== 'none' ? (
          <ChoiceSetting
            title={t('settings.homeHeatmaps.layout.popupTitle')}
            popupSubtitle={t('settings.homeHeatmaps.layout.popupSubtitle')}
            value={effectiveHeatmapLayout}
            options={heatmapLayouts}
            choices={HOME_HEATMAP_LAYOUT_CHOICES}
            onChange={(layout) => void SettingsService.set(SETTINGS.homeHeatmapLayout, layout)}
          />
        ) : null}
        <ChoiceSetting
          title={t('settings.homeBalanceScores.popupTitle')}
          popupSubtitle={t('settings.homeBalanceScores.popupSubtitle')}
          value={homeBalanceScores}
          options={HOME_BALANCE_SCORES_OPTIONS}
          choices={HOME_BALANCE_SCORES_CHOICES}
          onChange={(choice) => void SettingsService.set(SETTINGS.homeBalanceScores, choice)}
        />
      </ListGroup>
      <View className="mt-4">
        <ToggleInput items={toggleItems} />
      </View>
      <View className="mt-4">
        <ListGroup>
          <SettingsCard
            icon={<Pill size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
            title={t('settings.advancedSettings.manageSupplements')}
            subtitle={t('settings.advancedSettings.manageSupplementsSubtitle')}
            onPress={() => setIsSupplementsVisible(true)}
          />
        </ListGroup>
      </View>
      {/* eslint-disable local/no-sibling-modals -- only one opens at a time, under the settings modal that hosts this section */}
      <BottomPopUp
        visible={homeActionsPopupVisible}
        onClose={() => setHomeActionsPopupVisible(false)}
        title={t('settings.homeActions.popupTitle')}
        subtitle={t('settings.homeActions.popupSubtitle', {
          min: MIN_HOME_ACTIONS,
          max: MAX_HOME_ACTIONS,
        })}
      >
        <HomeActionsPicker
          selected={selectedHomeActions}
          available={availableHomeActions}
          onChange={handleHomeActionsChange}
        />
      </BottomPopUp>
      <ManageSupplementsModal
        visible={isSupplementsVisible}
        onClose={() => setIsSupplementsVisible(false)}
      />
      {/* eslint-enable local/no-sibling-modals */}
    </View>
  );
}
