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
import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import {
  HOME_ACTIONS,
  homeActionListLabel,
  reconcileHomeActions,
} from '@/components/home/homeActions';
import { HomeActionsPicker } from '@/components/home/HomeActionsPicker';
import { ManageSupplementsModal } from '@/components/modals/ManageSupplementsModal';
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

const HOME_SUMMARY_CARD_ICON: Record<HomeSummaryCard, typeof LayoutGrid> = {
  daily_summary: LayoutGrid,
  weekly_streak: Flame,
};

const HOME_HEATMAPS_ICON: Record<HomeHeatmaps, typeof LayoutGrid> = {
  none: EyeOff,
  workouts: Dumbbell,
  nutrition: Utensils,
  both: LayoutGrid,
};

const HOME_BALANCE_SCORES_ICON: Record<HomeBalanceScores, typeof LayoutGrid> = {
  none: EyeOff,
  training: Dumbbell,
  diet: Utensils,
  both: Gauge,
};

const HOME_HEATMAP_LAYOUT_ICON: Record<HomeHeatmapLayout, typeof LayoutGrid> = {
  full: Rows2,
  side_by_side: Columns2,
  compact: Rows3,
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

  const [homeCardPopupVisible, setHomeCardPopupVisible] = useState(false);
  const [heatmapsPopupVisible, setHeatmapsPopupVisible] = useState(false);
  const [heatmapLayoutPopupVisible, setHeatmapLayoutPopupVisible] = useState(false);
  const [balanceScoresPopupVisible, setBalanceScoresPopupVisible] = useState(false);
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

  const handleHomeSummaryCardChange = async (card: HomeSummaryCard) => {
    setHomeSummaryCard(card);
    setHomeCardPopupVisible(false);
    await SettingsService.setHomeSummaryCard(card);
  };

  const HomeSummaryCardIcon = HOME_SUMMARY_CARD_ICON[homeSummaryCard];
  const HeatmapsIcon = HOME_HEATMAPS_ICON[homeHeatmaps];
  const effectiveHeatmapLayout: HomeHeatmapLayout =
    homeHeatmapLayout === 'side_by_side' && homeHeatmaps !== 'both' ? 'full' : homeHeatmapLayout;
  const HeatmapLayoutIcon = HOME_HEATMAP_LAYOUT_ICON[effectiveHeatmapLayout];
  const BalanceScoresIcon = HOME_BALANCE_SCORES_ICON[homeBalanceScores];

  const handleHeatmapsChange = async (choice: HomeHeatmaps) => {
    setHeatmapsPopupVisible(false);
    await SettingsService.set(SETTINGS.homeHeatmaps, choice);
  };

  const handleHeatmapLayoutChange = async (layout: HomeHeatmapLayout) => {
    setHeatmapLayoutPopupVisible(false);
    await SettingsService.set(SETTINGS.homeHeatmapLayout, layout);
  };

  const handleBalanceScoresChange = async (choice: HomeBalanceScores) => {
    setBalanceScoresPopupVisible(false);
    await SettingsService.set(SETTINGS.homeBalanceScores, choice);
  };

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
          <SettingsCard
            icon={
              <HomeSummaryCardIcon size={theme.iconSize.xl} color={theme.colors.accent.primary} />
            }
            title={t('settings.homeSummaryCard.popupTitle')}
            subtitle={t(`settings.homeSummaryCard.options.${homeSummaryCard}.label`)}
            onPress={() => setHomeCardPopupVisible(true)}
          />
        ) : null}
        <SettingsCard
          icon={<HeatmapsIcon size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
          title={t('settings.homeHeatmaps.popupTitle')}
          subtitle={t(`settings.homeHeatmaps.options.${homeHeatmaps}.label`)}
          onPress={() => setHeatmapsPopupVisible(true)}
        />
        {homeHeatmaps !== 'none' ? (
          <SettingsCard
            icon={
              <HeatmapLayoutIcon size={theme.iconSize.xl} color={theme.colors.accent.primary} />
            }
            title={t('settings.homeHeatmaps.layout.popupTitle')}
            subtitle={t(`settings.homeHeatmaps.layout.options.${effectiveHeatmapLayout}.label`)}
            onPress={() => setHeatmapLayoutPopupVisible(true)}
          />
        ) : null}
        <SettingsCard
          icon={<BalanceScoresIcon size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
          title={t('settings.homeBalanceScores.popupTitle')}
          subtitle={t(`settings.homeBalanceScores.options.${homeBalanceScores}.label`)}
          onPress={() => setBalanceScoresPopupVisible(true)}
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
      <BottomPopUpMenu
        visible={homeCardPopupVisible}
        onClose={() => setHomeCardPopupVisible(false)}
        title={t('settings.homeSummaryCard.popupTitle')}
        subtitle={t('settings.homeSummaryCard.popupSubtitle')}
        items={HOME_SUMMARY_CARD_OPTIONS.map((card) => ({
          icon: HOME_SUMMARY_CARD_ICON[card],
          selected: card === homeSummaryCard,
          title: t(`settings.homeSummaryCard.options.${card}.label`),
          description: t(`settings.homeSummaryCard.options.${card}.description`),
          onPress: () => handleHomeSummaryCardChange(card),
        }))}
      />
      <BottomPopUpMenu
        visible={heatmapsPopupVisible}
        onClose={() => setHeatmapsPopupVisible(false)}
        title={t('settings.homeHeatmaps.popupTitle')}
        subtitle={t('settings.homeHeatmaps.popupSubtitle')}
        items={HOME_HEATMAPS_OPTIONS.map((choice) => ({
          icon: HOME_HEATMAPS_ICON[choice],
          selected: choice === homeHeatmaps,
          title: t(`settings.homeHeatmaps.options.${choice}.label`),
          description: t(`settings.homeHeatmaps.options.${choice}.description`),
          onPress: () => handleHeatmapsChange(choice),
        }))}
      />
      <BottomPopUpMenu
        visible={balanceScoresPopupVisible}
        onClose={() => setBalanceScoresPopupVisible(false)}
        title={t('settings.homeBalanceScores.popupTitle')}
        subtitle={t('settings.homeBalanceScores.popupSubtitle')}
        items={HOME_BALANCE_SCORES_OPTIONS.map((choice) => ({
          icon: HOME_BALANCE_SCORES_ICON[choice],
          selected: choice === homeBalanceScores,
          title: t(`settings.homeBalanceScores.options.${choice}.label`),
          description: t(`settings.homeBalanceScores.options.${choice}.description`),
          onPress: () => handleBalanceScoresChange(choice),
        }))}
      />
      <BottomPopUpMenu
        visible={heatmapLayoutPopupVisible}
        onClose={() => setHeatmapLayoutPopupVisible(false)}
        title={t('settings.homeHeatmaps.layout.popupTitle')}
        subtitle={t('settings.homeHeatmaps.layout.popupSubtitle')}
        items={HOME_HEATMAP_LAYOUT_OPTIONS.filter(
          (layout) => layout !== 'side_by_side' || homeHeatmaps === 'both'
        ).map((layout) => ({
          icon: HOME_HEATMAP_LAYOUT_ICON[layout],
          selected: layout === effectiveHeatmapLayout,
          title: t(`settings.homeHeatmaps.layout.options.${layout}.label`),
          description: t(`settings.homeHeatmaps.layout.options.${layout}.description`),
          onPress: () => handleHeatmapLayoutChange(layout),
        }))}
      />
      <ManageSupplementsModal
        visible={isSupplementsVisible}
        onClose={() => setIsSupplementsVisible(false)}
      />
      {/* eslint-enable local/no-sibling-modals */}
    </View>
  );
}
