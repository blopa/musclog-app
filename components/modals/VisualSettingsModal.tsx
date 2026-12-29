import {
  ArrowLeftRight,
  BarChart3,
  Beef,
  Camera,
  Clock,
  Columns2,
  Crosshair,
  Droplets,
  Dumbbell,
  EyeOff,
  Flame,
  Gamepad2,
  Gauge,
  Heart,
  LayoutGrid,
  Leaf,
  Mic,
  Monitor,
  Moon,
  Palette,
  Rocket,
  Rows2,
  Rows3,
  Sun,
  Utensils,
  UtensilsCrossed,
  Wheat,
  Wine,
  Zap,
} from 'lucide-react-native';
import { ListGroup } from 'platework/src/components/ListGroup';
import { OptionsMultiSelector } from 'platework/src/components/OptionsMultiSelector/OptionsMultiSelector';
import { PickerButton } from 'platework/src/components/PickerButton';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { changeThemeAnimated } from 'platework/src/transition/themeTransition';
import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import {
  HOME_ACTIONS,
  homeActionListLabel,
  reconcileHomeActions,
} from '@/components/home/homeActions';
import { HomeActionsPicker } from '@/components/home/HomeActionsPicker';
import { NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import { FoodQuickActionsPicker } from '@/components/settings/FoodQuickActionsPicker';
import {
  type HomeActionKey,
  MAX_HOME_ACTIONS,
  MIN_HOME_ACTIONS,
  parseHomeActions,
} from '@/constants/homeActions';
import { SETTINGS } from '@/constants/settingDefinitions';
import {
  FOOD_DIARY_GROUPING_OPTIONS,
  type FoodDiaryGrouping,
  HOME_BALANCE_SCORES_OPTIONS,
  HOME_HEATMAP_LAYOUT_OPTIONS,
  HOME_HEATMAPS_OPTIONS,
  type HomeBalanceScores,
  type HomeHeatmapLayout,
  type HomeHeatmaps,
  type HomeSummaryCard,
  NAV_CENTER_ACTION_CHOICES,
  NAV_ITEM_KEYS,
  type NavCenterAction,
  type NavItemKey,
  type ThemeOption,
} from '@/constants/settings';
import { TRACKING_FOCUSES, type TrackingFocus } from '@/constants/trackingFocus';
import { useSnackbar } from '@/context/SnackbarContext';
import { type AppearanceSettings, setAppearance } from '@/database/services/appearanceSettings';
import { SettingsService } from '@/database/services/SettingsService';
import { useAvailableHomeActions } from '@/hooks/useAvailableHomeActions';
import { useNavCenterAction } from '@/hooks/useNavCenterAction';
import { isNavItemAvailable, useNavigationItems } from '@/hooks/useNavigationItems';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { syncAppIconWithTheme } from '@/services/themeAppIcon';
import { setTrackingFocus } from '@/services/trackingFocus';
import { inBackground } from '@/utils/inBackground';
import {
  binaryToSelectedMacros,
  NUTRITION_DISPLAY_MACROS,
  type NutritionDisplayMacro,
  selectedMacrosToBinary,
} from '@/utils/nutritionDisplay';
import { speechCanBeSetUp } from '@/utils/speechAvailability';

import { FullScreenModal } from './FullScreenModal';
import { ThemePickerModal } from './ThemePickerModal';

type VisualSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

type SlotNumber = 1 | 2 | 3;

const MACRO_KEYS = NUTRITION_DISPLAY_MACROS;
type MacroKey = NutritionDisplayMacro;

const MACRO_ICON: Record<MacroKey, typeof Wheat> = {
  carbs: Wheat,
  protein: Beef,
  fats: Droplets,
  fiber: Leaf,
  alcohol: Wine,
};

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

const NAV_CENTER_ACTION_OPTIONS: Record<
  NavCenterAction,
  { icon: typeof Camera; labelKey: string; descriptionKey: string }
> = {
  auto: {
    icon: ArrowLeftRight,
    labelKey: 'settings.visualSettings.centerButton.options.auto.label',
    descriptionKey: 'settings.visualSettings.centerButton.options.auto.description',
  },
  camera: {
    icon: Camera,
    labelKey: 'settings.visualSettings.centerButton.options.camera.label',
    descriptionKey: 'settings.visualSettings.centerButton.options.camera.description',
  },
  voice: {
    icon: Mic,
    labelKey: 'settings.visualSettings.centerButton.options.voice.label',
    descriptionKey:
      Platform.OS === 'web'
        ? 'settings.visualSettings.centerButton.options.voice.descriptionWeb'
        : 'settings.visualSettings.centerButton.options.voice.description',
  },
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

const HOME_HEATMAP_LAYOUT_ICON: Record<HomeHeatmapLayout, typeof LayoutGrid> = {
  full: Rows2,
  side_by_side: Columns2,
  compact: Rows3,
};

const TRACKING_FOCUS_ICON: Record<TrackingFocus, typeof LayoutGrid> = {
  both: LayoutGrid,
  workout: Dumbbell,
  nutrition: UtensilsCrossed,
};

const THEME_ICON: Record<ThemeOption, typeof Monitor> = {
  system: Monitor,
  'kinetic-depth': Moon,
  'kinetic-light': Sun,
  'kinetic-shock': Palette,
  'kinetic-volt': Zap,
  'kinetic-blush': Heart,
  'kinetic-varia': Rocket,
  'kinetic-scope': Crosshair,
  'kinetic-retro': Gamepad2,
  'kinetic-retro-light': Gamepad2,
};

export function VisualSettingsModal({ visible, onClose }: VisualSettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { rawSlots, isCycleActive, setNavSlot } = useNavigationItems();
  const {
    theme: themePreference,
    themePlated,
    themeBackground,
    trackingFocus,
    showHomeSteps,
    homeHeatmaps,
    homeHeatmapLayout,
    homeBalanceScores,
    foodDiaryCompact,
    foodDiaryGrouping,
    animatedLoggy,
    showLoggy,
    hapticFeedback,
  } = useSettings();
  const {
    choice: centerChoice,
    resolved: centerResolved,
    speechAvailability,
  } = useNavCenterAction();

  const [trackingFocusPopupVisible, setTrackingFocusPopupVisible] = useState(false);
  const [centerActionPopupVisible, setCenterActionPopupVisible] = useState(false);
  const [themePopupVisible, setThemePopupVisible] = useSubModalVisibility(visible);
  const [activeSlot, setActiveSlot] = useState<SlotNumber | null>(null);
  const [macrosPopupVisible, setMacrosPopupVisible] = useState(false);
  const [selectedMacros, setSelectedMacros] = useState<MacroKey[]>([...MACRO_KEYS]);
  const [homeCardPopupVisible, setHomeCardPopupVisible] = useState(false);
  const [heatmapsPopupVisible, setHeatmapsPopupVisible] = useState(false);
  const [heatmapLayoutPopupVisible, setHeatmapLayoutPopupVisible] = useState(false);
  const [balanceScoresPopupVisible, setBalanceScoresPopupVisible] = useState(false);
  const [foodGroupingPopupVisible, setFoodGroupingPopupVisible] = useState(false);
  const [homeSummaryCard, setHomeSummaryCard] = useState<HomeSummaryCard>('daily_summary');
  const [homeActionsPopupVisible, setHomeActionsPopupVisible] = useState(false);
  const [selectedHomeActions, setSelectedHomeActions] = useState<readonly HomeActionKey[]>([]);

  const availableHomeActions = useAvailableHomeActions();
  const currentAvailableHomeActions = useEffectEvent(() => availableHomeActions);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const available = currentAvailableHomeActions();
    inBackground(
      SettingsService.getNutritionDisplay().then((binary) => {
        setSelectedMacros(binaryToSelectedMacros(binary));
      }),
      'VisualSettingsModal.SettingsService.getNutritionDisplay'
    );
    inBackground(
      SettingsService.getHomeSummaryCard().then(setHomeSummaryCard),
      'VisualSettingsModal.SettingsService.getHomeSummaryCard'
    );
    inBackground(
      SettingsService.getHomeActions().then((raw) => {
        setSelectedHomeActions(
          reconcileHomeActions(parseHomeActions(raw), available, trackingFocus)
        );
      }),
      'VisualSettingsModal.SettingsService.getHomeActions'
    );
  }, [visible, trackingFocus]);

  const handleAppearanceChange = async (appearance: AppearanceSettings) => {
    const { preference, plated, background } = appearance;
    const shouldSyncIcon = preference !== themePreference || plated !== themePlated;
    if (!shouldSyncIcon && background === themeBackground) {
      return;
    }

    await changeThemeAnimated(() => setAppearance(appearance));
    if (shouldSyncIcon) {
      inBackground(
        syncAppIconWithTheme(preference).then((willChange) => {
          if (willChange) {
            showSnackbar('success', t('settings.theme.iconAppliesLater'));
          }
        }),
        'VisualSettingsModal.syncAppIconWithTheme'
      );
    }
  };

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

  const handleFoodGroupingChange = async (grouping: FoodDiaryGrouping) => {
    setFoodGroupingPopupVisible(false);
    await SettingsService.set(SETTINGS.foodDiaryGrouping, grouping);
  };

  const TrackingFocusIcon = TRACKING_FOCUS_ICON[trackingFocus];

  const handleTrackingFocusChange = async (focus: TrackingFocus) => {
    setTrackingFocusPopupVisible(false);
    await setTrackingFocus(focus);
  };

  const handleCenterActionChange = async (choice: NavCenterAction) => {
    setCenterActionPopupVisible(false);
    await SettingsService.set(SETTINGS.navCenterAction, choice);
  };

  const canChooseVoice = speechCanBeSetUp(speechAvailability) || centerResolved === 'voice';
  const centerAction = NAV_CENTER_ACTION_OPTIONS[centerChoice];
  const CenterIcon = centerAction.icon;
  const foodGrouping = FOOD_DIARY_GROUPING_CHOICES[foodDiaryGrouping];
  const ThemeIcon = THEME_ICON[themePreference];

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

  const currentSlots = rawSlots;

  const slotLabels: Record<SlotNumber, string> = {
    1: t('settings.visualSettings.slot1Label'),
    2: t('settings.visualSettings.slot2Label'),
    3: t('settings.visualSettings.slot3Label'),
  };

  const getItemLabel = (item: NavItemKey): string => t(`settings.visualSettings.navItems.${item}`);

  const getItemDescription = (item: NavItemKey): string => {
    const inSlot = ([1, 2, 3] as SlotNumber[]).find(
      (s) => s !== activeSlot && currentSlots[s] === item
    );
    if (inSlot) {
      return t('settings.visualSettings.currentlyInSlot', { slot: inSlot });
    }

    return '';
  };

  const menuItems =
    activeSlot !== null
      ? NAV_ITEM_KEYS.filter((item) => isNavItemAvailable(item, isCycleActive)).map((item) => ({
          icon: NAV_DESTINATIONS[item].icon,
          selected: currentSlots[activeSlot] === item,
          title: getItemLabel(item),
          description: getItemDescription(item),
          onPress: () => {
            inBackground(setNavSlot(activeSlot, item), 'VisualSettingsModal.setNavSlot');
          },
        }))
      : [];

  const renderPickerButton = (slot: SlotNumber) => {
    const currentItem = currentSlots[slot];
    const Icon = NAV_DESTINATIONS[currentItem].icon;

    return (
      <View key={slot} className="mb-4">
        <Text
          className="mb-1.5 ml-1 text-sm font-medium"
          style={{ color: theme.colors.text.secondary }}
        >
          {slotLabels[slot]}
        </Text>
        <PickerButton
          label={getItemLabel(currentItem)}
          icon={<Icon size={theme.iconSize.md} color={theme.colors.accent.primary} />}
          onPress={() => setActiveSlot(slot)}
        />
      </View>
    );
  };

  return (
    <FullScreenModal visible={visible} onClose={onClose} title={t('settings.visualSettings.title')}>
      <View className="gap-8 py-6">
        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
            {t('settings.trackingFocus.sectionTitle')}
          </Text>
          <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('settings.trackingFocus.sectionSubtitle')}
          </Text>
          <PickerButton
            testID="visual-settings-tracking-focus"
            icon={
              <TrackingFocusIcon size={theme.iconSize.md} color={theme.colors.accent.primary} />
            }
            label={t(`settings.trackingFocus.options.${trackingFocus}.label`)}
            onPress={() => setTrackingFocusPopupVisible(true)}
          />
        </View>

        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
            {t('settings.homeActions.sectionTitle')}
          </Text>
          <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('settings.homeActions.sectionSubtitle')}
          </Text>
          <PickerButton
            icon={<LayoutGrid size={theme.iconSize.md} color={theme.colors.accent.primary} />}
            label={homeActionsSummary()}
            onPress={() => setHomeActionsPopupVisible(true)}
          />
        </View>

        <View style={{ marginHorizontal: theme.spacing.padding.base }}>
          <ListGroup>
            <SettingsCard
              title={t('settings.theme.sectionTitle')}
              subtitle={t(`settings.theme.options.${themePreference}.label`)}
              icon={<ThemeIcon />}
              onPress={() => setThemePopupVisible(true)}
            />
          </ListGroup>
        </View>

        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
            {t('settings.visualSettings.sectionTitle')}
          </Text>
          <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('settings.visualSettings.sectionSubtitle')}
          </Text>

          {canChooseVoice ? (
            <View className="mb-4">
              <Text
                className="mb-1.5 ml-1 text-sm font-medium"
                style={{ color: theme.colors.text.secondary }}
              >
                {t('settings.visualSettings.centerButton.label')}
              </Text>
              <PickerButton
                label={t(centerAction.labelKey)}
                icon={<CenterIcon size={theme.iconSize.md} color={theme.colors.accent.primary} />}
                onPress={() => setCenterActionPopupVisible(true)}
              />
            </View>
          ) : null}
          {renderPickerButton(1)}
          {renderPickerButton(2)}
          {renderPickerButton(3)}
        </View>

        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
            {t('settings.nutritionDisplay.sectionTitle')}
          </Text>
          <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('settings.nutritionDisplay.sectionSubtitle')}
          </Text>
          <PickerButton
            icon={<BarChart3 size={20} />}
            label={macroSummaryLabel()}
            onPress={() => setMacrosPopupVisible(true)}
          />
        </View>

        <View style={{ marginHorizontal: theme.spacing.padding.base }}>
          <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
            {t('settings.foodDiary.sectionTitle')}
          </Text>
          <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('settings.foodDiary.sectionSubtitle')}
          </Text>
          <PickerButton
            icon={
              <foodGrouping.icon size={theme.iconSize.md} color={theme.colors.accent.primary} />
            }
            label={t(foodGrouping.labelKey)}
            onPress={() => setFoodGroupingPopupVisible(true)}
          />
          <View className="mt-4">
            <ToggleInput
              items={[
                {
                  key: 'food_diary_compact',
                  label: t('settings.foodDiary.compact.title'),
                  subtitle: t('settings.foodDiary.compact.description'),
                  value: foodDiaryCompact,
                  onValueChange: (v: boolean) =>
                    void SettingsService.set(SETTINGS.foodDiaryCompact, v),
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
        </View>

        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          {trackingFocus === 'both' ? (
            <>
              <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
                {t('settings.homeSummaryCard.sectionTitle')}
              </Text>
              <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
                {t('settings.homeSummaryCard.sectionSubtitle')}
              </Text>
              <PickerButton
                icon={
                  <HomeSummaryCardIcon
                    size={theme.iconSize.md}
                    color={theme.colors.accent.primary}
                  />
                }
                label={t(`settings.homeSummaryCard.options.${homeSummaryCard}.label`)}
                onPress={() => setHomeCardPopupVisible(true)}
              />
            </>
          ) : null}
          <View className={trackingFocus === 'both' ? 'mt-4' : undefined}>
            <ToggleInput
              items={[
                {
                  key: 'show_home_steps',
                  label: t('settings.homeDailyStats.showHomeSteps.title'),
                  subtitle: t('settings.homeDailyStats.showHomeSteps.description'),
                  value: showHomeSteps,
                  onValueChange: (v: boolean) =>
                    void SettingsService.set(SETTINGS.showHomeSteps, v),
                },
              ]}
            />
          </View>
        </View>

        <View style={{ marginHorizontal: theme.spacing.padding.base }}>
          <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
            {t('settings.homeHeatmaps.sectionTitle')}
          </Text>
          <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('settings.homeHeatmaps.sectionSubtitle')}
          </Text>
          <PickerButton
            icon={<HeatmapsIcon size={theme.iconSize.md} color={theme.colors.accent.primary} />}
            label={t(`settings.homeHeatmaps.options.${homeHeatmaps}.label`)}
            onPress={() => setHeatmapsPopupVisible(true)}
          />
          {homeHeatmaps !== 'none' ? (
            <View className="mt-3">
              <PickerButton
                icon={
                  <HeatmapLayoutIcon size={theme.iconSize.md} color={theme.colors.accent.primary} />
                }
                label={t(`settings.homeHeatmaps.layout.options.${effectiveHeatmapLayout}.label`)}
                onPress={() => setHeatmapLayoutPopupVisible(true)}
              />
            </View>
          ) : null}
        </View>

        <View style={{ marginHorizontal: theme.spacing.padding.base }}>
          <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
            {t('settings.homeBalanceScores.sectionTitle')}
          </Text>
          <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('settings.homeBalanceScores.sectionSubtitle')}
          </Text>
          <PickerButton
            icon={
              <BalanceScoresIcon size={theme.iconSize.md} color={theme.colors.accent.primary} />
            }
            label={t(`settings.homeBalanceScores.options.${homeBalanceScores}.label`)}
            onPress={() => setBalanceScoresPopupVisible(true)}
          />
        </View>

        <View style={{ marginHorizontal: theme.spacing.padding.base }}>
          <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
            {t('settings.loggy.sectionTitle')}
          </Text>
          <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('settings.loggy.sectionSubtitle')}
          </Text>
          <ToggleInput
            items={[
              {
                key: 'show_loggy',
                label: t('settings.loggy.show.title'),
                subtitle: t('settings.loggy.show.description'),
                value: showLoggy,
                onValueChange: (v: boolean) => void SettingsService.set(SETTINGS.showLoggy, v),
              },
              ...(showLoggy
                ? [
                    {
                      key: 'animated_loggy',
                      label: t('settings.loggy.animated.title'),
                      subtitle: t('settings.loggy.animated.description'),
                      value: animatedLoggy,
                      onValueChange: (v: boolean) =>
                        void SettingsService.set(SETTINGS.animatedLoggy, v),
                    },
                  ]
                : []),
            ]}
          />
        </View>

        <View style={{ marginHorizontal: theme.spacing.padding.base }}>
          <Text className="mb-1 px-1 text-lg font-semibold text-text-primary">
            {t('settings.haptics.sectionTitle')}
          </Text>
          <Text className="mb-3 px-1 text-sm" style={{ color: theme.colors.text.secondary }}>
            {t('settings.haptics.sectionSubtitle')}
          </Text>
          <ToggleInput
            items={[
              {
                key: 'haptic_feedback',
                label: t('settings.haptics.feedback.title'),
                subtitle: t('settings.haptics.feedback.description'),
                value: hapticFeedback,
                onValueChange: (v: boolean) => void SettingsService.set(SETTINGS.hapticFeedback, v),
              },
            ]}
          />
        </View>
      </View>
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
      <BottomPopUpMenu
        visible={activeSlot !== null}
        onClose={() => setActiveSlot(null)}
        title={activeSlot !== null ? slotLabels[activeSlot] : ''}
        subtitle={t('settings.visualSettings.selectItem')}
        items={menuItems}
      />
      <BottomPopUpMenu
        visible={trackingFocusPopupVisible}
        onClose={() => setTrackingFocusPopupVisible(false)}
        title={t('settings.trackingFocus.sectionTitle')}
        subtitle={t('settings.trackingFocus.sectionSubtitle')}
        items={TRACKING_FOCUSES.map((focus) => ({
          icon: TRACKING_FOCUS_ICON[focus],
          selected: focus === trackingFocus,
          title: t(`settings.trackingFocus.options.${focus}.label`),
          description: t(`settings.trackingFocus.options.${focus}.description`),
          onPress: () => void handleTrackingFocusChange(focus),
        }))}
      />
      <BottomPopUpMenu
        visible={centerActionPopupVisible}
        onClose={() => setCenterActionPopupVisible(false)}
        title={t('settings.visualSettings.centerButton.popupTitle')}
        subtitle={t('settings.visualSettings.centerButton.popupSubtitle')}
        items={NAV_CENTER_ACTION_CHOICES.map((choice) => ({
          icon: NAV_CENTER_ACTION_OPTIONS[choice].icon,
          selected: choice === centerChoice,
          title: t(NAV_CENTER_ACTION_OPTIONS[choice].labelKey),
          description: t(NAV_CENTER_ACTION_OPTIONS[choice].descriptionKey),
          onPress: () => handleCenterActionChange(choice),
        }))}
      />
      {visible && themePopupVisible ? (
        <ThemePickerModal
          initial={{
            preference: themePreference,
            plated: themePlated ?? null,
            background: themeBackground ?? null,
          }}
          onClose={() => setThemePopupVisible(false)}
          onApply={handleAppearanceChange}
        />
      ) : null}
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
    </FullScreenModal>
  );
}
