import {
  ArrowLeftRight,
  Camera,
  Crosshair,
  Dumbbell,
  Gamepad2,
  Heart,
  LayoutGrid,
  Mic,
  Monitor,
  Moon,
  Palette,
  Rocket,
  Sun,
  UtensilsCrossed,
  Zap,
} from 'lucide-react-native';
import { ListGroup } from 'platework/src/components/ListGroup';
import { PickerButton } from 'platework/src/components/PickerButton';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { changeThemeAnimated } from 'platework/src/transition/themeTransition';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { NAV_DESTINATIONS } from '@/components/navigation/navDestinations';
import { HomeSettingsSection } from '@/components/settings/HomeSettingsSection';
import { ProgressSettingsSection } from '@/components/settings/ProgressSettingsSection';
import { SETTINGS } from '@/constants/settingDefinitions';
import {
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
import { useNavCenterAction } from '@/hooks/useNavCenterAction';
import { isNavItemAvailable, useNavigationItems } from '@/hooks/useNavigationItems';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { syncAppIconWithTheme } from '@/services/themeAppIcon';
import { setTrackingFocus } from '@/services/trackingFocus';
import { inBackground } from '@/utils/inBackground';
import { speechCanBeSetUp } from '@/utils/speechAvailability';

import { FullScreenModal } from './FullScreenModal';
import { ThemePickerModal } from './ThemePickerModal';

type VisualSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

type SlotNumber = 1 | 2 | 3;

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
  const ThemeIcon = THEME_ICON[themePreference];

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

        <View style={{ marginHorizontal: theme.spacing.padding.base }}>
          <HomeSettingsSection visible={visible} />
        </View>

        <View style={{ marginHorizontal: theme.spacing.padding.base }}>
          <ProgressSettingsSection />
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
    </FullScreenModal>
  );
}
