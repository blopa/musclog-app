import { Activity, Droplets, Footprints, LayoutGrid, Pill } from 'lucide-react-native';
import { IconBadge } from 'platework/src/components/IconBadge';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { HOME_ACTIONS, homeActionListLabel } from '@/components/home/homeActions';
import { HomeActionsPicker } from '@/components/home/HomeActionsPicker';
import { ManageSupplementsModal } from '@/components/modals/ManageSupplementsModal';
import { ChoiceSetting } from '@/components/settings/ChoiceSetting';
import { type HomeActionKey, MAX_HOME_ACTIONS, MIN_HOME_ACTIONS } from '@/constants/homeActions';
import {
  HOME_BALANCE_SCORES_COPY,
  HOME_HEATMAP_LAYOUT_COPY,
  HOME_HEATMAPS_COPY,
  HOME_SUMMARY_CARD_COPY,
} from '@/constants/settingChoices';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SETTING_ROWS } from '@/constants/settingRows';
import {
  HOME_BALANCE_SCORES_OPTIONS,
  HOME_HEATMAP_LAYOUT_OPTIONS,
  HOME_HEATMAPS_OPTIONS,
  HOME_SUMMARY_CARD_OPTIONS,
  type HomeHeatmapLayout,
  type HomeSummaryCard,
} from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import { useAvailableHomeActions } from '@/hooks/useAvailableHomeActions';
import { useReconciledHomeActions } from '@/hooks/useReconciledHomeActions';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';

export function HomeSettingsSection({ visible }: { visible: boolean }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const {
    trackingFocus,
    homeSummaryCard,
    homeActions,
    showHomeSteps,
    homeHeatmaps,
    homeHeatmapLayout,
    homeBalanceScores,
    showDailyMoodPrompt,
    showDailyWaterPrompt,
    showDailySupplementPrompt,
  } = useSettings();

  const [homeActionsPopupVisible, setHomeActionsPopupVisible] = useState(false);
  const [isSupplementsVisible, setIsSupplementsVisible] = useSubModalVisibility(visible);

  const availableHomeActions = useAvailableHomeActions();
  const selectedHomeActions = useReconciledHomeActions(homeActions);

  const handleHomeSummaryCardChange = (card: HomeSummaryCard) => {
    void SettingsService.set(SETTINGS.homeSummaryCard, card);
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

    await SettingsService.set(SETTINGS.homeActions, keys);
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
      label: t(SETTING_ROWS.showHomeSteps.titleKey),
      subtitle: t(SETTING_ROWS.showHomeSteps.descriptionKey),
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
      label: t(SETTING_ROWS.showDailyMoodPrompt.titleKey),
      subtitle: t(SETTING_ROWS.showDailyMoodPrompt.descriptionKey),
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
      label: t(SETTING_ROWS.showDailyWaterPrompt.titleKey),
      subtitle: t(SETTING_ROWS.showDailyWaterPrompt.descriptionKey),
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
      label: t(SETTING_ROWS.showDailySupplementPrompt.titleKey),
      subtitle: t(SETTING_ROWS.showDailySupplementPrompt.descriptionKey),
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
            choices={HOME_SUMMARY_CARD_COPY}
            onChange={handleHomeSummaryCardChange}
          />
        ) : null}
        <ChoiceSetting
          title={t('settings.homeHeatmaps.popupTitle')}
          popupSubtitle={t('settings.homeHeatmaps.popupSubtitle')}
          value={homeHeatmaps}
          options={HOME_HEATMAPS_OPTIONS}
          choices={HOME_HEATMAPS_COPY}
          onChange={(choice) => void SettingsService.set(SETTINGS.homeHeatmaps, choice)}
        />
        {homeHeatmaps !== 'none' ? (
          <ChoiceSetting
            title={t('settings.homeHeatmaps.layout.popupTitle')}
            popupSubtitle={t('settings.homeHeatmaps.layout.popupSubtitle')}
            value={effectiveHeatmapLayout}
            options={heatmapLayouts}
            choices={HOME_HEATMAP_LAYOUT_COPY}
            onChange={(layout) => void SettingsService.set(SETTINGS.homeHeatmapLayout, layout)}
          />
        ) : null}
        <ChoiceSetting
          title={t('settings.homeBalanceScores.popupTitle')}
          popupSubtitle={t('settings.homeBalanceScores.popupSubtitle')}
          value={homeBalanceScores}
          options={HOME_BALANCE_SCORES_OPTIONS}
          choices={HOME_BALANCE_SCORES_COPY}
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
