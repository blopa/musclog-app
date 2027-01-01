import { SETTINGS } from '@/constants/settingDefinitions';
import { useRouter } from 'expo-router';
import {
  ArrowRight,
  ChevronRight,
  Download,
  Dumbbell,
  Languages,
  LayoutGrid,
  type LucideIcon,
  ScanLine,
  Utensils,
} from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { useScrollFade } from 'platework/src/hooks/useScrollFade';
import { PlatedKey } from 'platework/src/skin/PlatedKey';
import { PlatedOptionCard, PlatedOptionTile } from 'platework/src/skin/PlatedOptionRow';
import { isPlated, type ToneName } from 'platework/src/theme/skin';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { useHasCamera } from '@/components/CameraView';
import { OpticalReceiveModal } from '@/components/modals/OpticalReceiveModal';
import { RestoreConfirmationModal } from '@/components/modals/RestoreConfirmationModal';
import { LandingHero } from '@/components/onboarding/LandingHero';
import { LandingSetupFailed } from '@/components/onboarding/LandingSetupFailed';
import { ScreenLayout } from '@/components/ScreenLayout';
import { CURRENT_ONBOARDING_VERSION } from '@/constants/misc';
import { type TrackingFocus } from '@/constants/trackingFocus';
import { useConfettiInteractions } from '@/context/ConfettiInteractionsContext';
import { useSnackbar } from '@/context/SnackbarContext';
import type { AskToContinue } from '@/database/importDb';
import { seedDevData } from '@/database/seeders/dev';
import { seedProductionData } from '@/database/seeders/prod';
import SettingsService from '@/database/services/SettingsService';
import { verifyDatabaseTables } from '@/database/verify';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useTheme } from '@/hooks/useTheme';
import { AVAILABLE_LANGUAGES, languageLabels } from '@/lang/lang';
import { ensureGuestUsername } from '@/services/guestUsername';
import { setTrackingFocus } from '@/services/trackingFocus';
import { isProduction, reloadApp } from '@/utils/app';
import {
  importDatabase,
  shouldSeedDevData,
  shouldSeedLayoutAuditData,
  shouldSeedRecipeScreenshotData,
} from '@/utils/file';
import { handleError } from '@/utils/handleError';
import { onboardingRoute, onboardingScreens, toHref } from '@/utils/onboardingRoutes';
import { setOnboardingCompleted } from '@/utils/onboardingService';
import { websitePageUrl } from '@/utils/websiteUrl';

const LANDING_POSE_MAX_HEIGHT = 152;
const LANDING_RESERVED_HEIGHT = 744;
const LANDING_KEY_FACE = 36;

type LandingActionKeyProps = {
  icon: LucideIcon;
  tone: ToneName;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
};

function LandingActionKey({
  icon: Icon,
  tone,
  accessibilityLabel,
  disabled,
  onPress,
}: LandingActionKeyProps) {
  const theme = useTheme();
  const opacity = disabled ? theme.colors.opacity.medium : theme.colors.opacity.full;

  if (isPlated(theme.skin)) {
    return (
      <PlatedKey
        face={LANDING_KEY_FACE}
        tone={tone}
        radius={theme.borderRadius.control}
        onPress={onPress}
        disabled={disabled}
        keepsLookWhenDisabled
        accessibilityLabel={accessibilityLabel}
        style={{ opacity }}
      >
        {(ink) => <Icon size={20} color={ink} />}
      </PlatedKey>
    );
  }

  return (
    <TouchableOpacity
      className="rounded-control p-2"
      style={{
        backgroundColor: theme.colors.background.scrim30,
        opacity,
      }}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
    >
      <Icon size={20} color={theme.colors.text.primary} />
    </TouchableOpacity>
  );
}

type FocusOptionConfig = {
  focus: TrackingFocus;
  titleKey: string;
  subtitleKey: string;
  icon: LucideIcon;
  testID: string;
};

const FOCUS_OPTIONS: FocusOptionConfig[] = [
  {
    focus: 'both',
    titleKey: 'onboarding.landing.focusBoth',
    subtitleKey: 'onboarding.landing.focusBothSubtitle',
    icon: LayoutGrid,
    testID: 'onboarding-focus-both',
  },
  {
    focus: 'workout',
    titleKey: 'onboarding.landing.focusWorkouts',
    subtitleKey: 'onboarding.landing.focusWorkoutsSubtitle',
    icon: Dumbbell,
    testID: 'onboarding-focus-workout',
  },
  {
    focus: 'nutrition',
    titleKey: 'onboarding.landing.focusNutrition',
    subtitleKey: 'onboarding.landing.focusNutritionSubtitle',
    icon: Utensils,
    testID: 'onboarding-focus-nutrition',
  },
];

type FocusOptionCardProps = {
  index: number;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  testID: string;
  disabled: boolean;
  onPress: () => void;
};

function FocusOptionCard({
  index,
  title,
  subtitle,
  icon: Icon,
  testID,
  disabled,
  onPress,
}: FocusOptionCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();

  if (isPlated(theme.skin)) {
    return (
      <PlatedOptionCard
        index={index}
        selected={false}
        disabled={disabled}
        dimmed={disabled}
        accessibilityRole="button"
        accessibilityLabel={title}
        testID={testID}
        onPress={onPress}
      >
        {({ ink, inkSoft }) => (
          <>
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <PlatedOptionTile index={index} icon={Icon} />
              <View className="min-w-0 flex-1">
                <Text className="text-lg font-bold" style={[displayFont, { color: ink }]}>
                  {title}
                </Text>
                <Text className="text-xs" style={{ color: inkSoft }}>
                  {subtitle}
                </Text>
              </View>
            </View>
            <ChevronIndicator
              compact
              icon={ChevronRight}
              size={theme.iconSize.sm}
              color={inkSoft}
            />
          </>
        )}
      </PlatedOptionCard>
    );
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      className="flex-row items-center justify-between gap-3 rounded-control px-4 py-3.5 active:opacity-80"
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderWidth: 1.5,
        borderColor: theme.colors.border.light,
        opacity: disabled ? theme.colors.opacity.medium : theme.colors.opacity.full,
      }}
    >
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        <View
          className="items-center justify-center rounded-full"
          style={{
            width: 36,
            height: 36,
            backgroundColor: theme.colors.accent.primary + '22',
          }}
        >
          <Icon size={18} color={theme.colors.accent.primary} />
        </View>
        <View className="min-w-0 flex-1">
          <Text
            className="font-semibold"
            style={{
              color: theme.colors.text.primary,
              fontSize: theme.typography.fontSize.base,
            }}
          >
            {title}
          </Text>
          <Text
            style={{
              color: theme.colors.text.secondary,
              fontSize: theme.typography.fontSize.xs,
            }}
          >
            {subtitle}
          </Text>
        </View>
      </View>
      <ChevronIndicator
        compact
        icon={ChevronRight}
        size={theme.iconSize.sm}
        color={theme.colors.text.tertiary}
      />
    </Pressable>
  );
}

export default function LandingScreen() {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const { t, i18n } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const router = useRouter();
  const { spendOnboardingCelebration } = useConfettiInteractions();
  const { height: windowHeight, fontScale } = useWindowDimensions();
  const poseHeight = Math.min(
    LANDING_POSE_MAX_HEIGHT,
    windowHeight - LANDING_RESERVED_HEIGHT * Math.max(1, fontScale)
  );
  const getInitStatusText = () => {
    if (initPhase === 'migrating' && initStep) {
      return t('onboarding.landing.migratingStep', {
        step: t(`onboarding.landing.migrationSteps.${initStep}`),
      });
    }

    if (initPhase === 'migrating') {
      return t('onboarding.landing.migratingData');
    }

    return t('onboarding.landing.preparingApp');
  };

  const [isInitializing, setIsInitializing] = useState(true);
  const [setupFailed, setSetupFailed] = useState(false);
  const [initPhase, setInitPhase] = useState<'seeding' | 'migrating' | null>(null);
  const [initStep, setInitStep] = useState<string | null>(null);
  const [initProgressCurrent, setInitProgressCurrent] = useState<number | null>(null);
  const [initProgressTotal, setInitProgressTotal] = useState<number | null>(null);

  const [importModalVisible, setImportModalVisible] = useState(false);
  const [opticalImportVisible, setOpticalImportVisible] = useState(false);
  const [languageMenuVisible, setLanguageMenuVisible] = useState(false);
  const [savingLanguage, setSavingLanguage] = useState(false);
  const hasCamera = useHasCamera();
  const [decryptionPhrase, setDecryptionPhrase] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectingFocus, setSelectingFocus] = useState(false);
  useKeepScreenAwake('onboarding-import', loading);
  const { showSnackbar } = useSnackbar();
  const { scrollProps, FadeIndicator } = useScrollFade();

  const handleLanguageChange = async (language: string) => {
    setSavingLanguage(true);
    try {
      await SettingsService.set(SETTINGS.language, language);
      await i18n.changeLanguage(language);
    } catch (error) {
      handleError(error, 'landing.changeLanguage', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setSavingLanguage(false);
    }
  };

  useEffect(() => {
    const initializeApp = async () => {
      try {
        if (!isProduction()) {
          const result = await verifyDatabaseTables();
          if (!result.success) {
            console.error('[WARN] DATABASE NOT INITIALIZED PROPERLY');
            console.error('Missing tables:', result.missingTables);
            console.error('Solution: Uninstall the app completely and reinstall it.');
          }
        }

        await seedProductionData({
          onProgress: (info) => {
            setInitPhase(info.phase);
            setInitStep(info.step ?? null);
            setInitProgressCurrent(info.current ?? null);
            setInitProgressTotal(info.total ?? null);
          },
        });

        if (shouldSeedDevData()) {
          await seedDevData({
            layoutAuditData: shouldSeedLayoutAuditData(),
            recipeScreenshotData: shouldSeedRecipeScreenshotData(),
          });

          router.navigate('/app');
        }
      } catch (error) {
        setSetupFailed(true);
        handleError(error, 'landing.initializeApp', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      } finally {
        setIsInitializing(false);
      }
    };

    // eslint-disable-next-line react-you-might-not-need-an-effect/no-initialize-state, @typescript-eslint/no-floating-promises -- seedProductionData progress callbacks write the state from outside React while the app starts
    initializeApp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleImportConfirm = useCallback(
    async (askToContinue: AskToContinue) => {
      setLoading(true);
      try {
        const imported = await importDatabase({
          decryptionPhrase: decryptionPhrase || undefined,
          askToContinue,
        });
        if (!imported) {
          return false;
        }

        await setOnboardingCompleted(undefined, { markAnnouncementsSeen: false });
        setImportModalVisible(false);
        setDecryptionPhrase('');
        showSnackbar('success', t('settings.advancedSettings.restoreConfirm.success'));
        router.replace('/app');
        return true;
      } catch (err) {
        console.error('Import failed:', err);
        showSnackbar('error', t('settings.advancedSettings.importFailedMessage'));
        return false;
      } finally {
        setLoading(false);
      }
    },
    [decryptionPhrase, router, showSnackbar, t]
  );

  const handleSelectFocus = useCallback(
    async (focus: TrackingFocus) => {
      if (selectingFocus) {
        return;
      }

      setSelectingFocus(true);
      try {
        await setTrackingFocus(focus);
        const firstScreen = onboardingScreens('quick', focus)[0];
        router.navigate(toHref(onboardingRoute('quick', focus, firstScreen)));
      } catch (error) {
        handleError(error, 'landing.selectFocus', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      } finally {
        setSelectingFocus(false);
      }
    },
    [router, selectingFocus, t]
  );

  const handleSkipSetup = useCallback(async () => {
    if (selectingFocus) {
      return;
    }

    setSelectingFocus(true);
    try {
      await ensureGuestUsername();
      await setOnboardingCompleted(CURRENT_ONBOARDING_VERSION);
      await spendOnboardingCelebration();
      router.replace('/app');
    } catch (error) {
      handleError(error, 'landing.skipSetup', {
        snackbarMessage: t('errors.somethingWentWrong'),
      });
    } finally {
      setSelectingFocus(false);
    }
  }, [router, selectingFocus, spendOnboardingCelebration, t]);

  return (
    <ScreenLayout>
      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        <View className="flex-1">
          <ScrollView
            {...scrollProps}
            className="flex-1"
            contentContainerStyle={{ flexGrow: 1 }}
            showsVerticalScrollIndicator={false}
          >
            <View className="w-full max-w-md grow justify-between self-center px-6">
              <View
                className="flex-row items-center justify-between gap-2"
                style={{ minHeight: theme.size['12'] }}
              >
                <LandingActionKey
                  icon={Languages}
                  tone="cyan"
                  onPress={() => setLanguageMenuVisible(true)}
                  disabled={isInitializing || setupFailed || savingLanguage}
                  accessibilityLabel={t('settings.basicSettings.language')}
                />
                <View className="flex-row items-center gap-2">
                  <LandingActionKey
                    icon={Download}
                    tone="cyan"
                    onPress={() => setImportModalVisible(true)}
                    disabled={isInitializing || setupFailed}
                    accessibilityLabel={t('onboarding.landing.importData')}
                  />
                  {hasCamera ? (
                    <LandingActionKey
                      icon={ScanLine}
                      tone="lilac"
                      onPress={() => setOpticalImportVisible(true)}
                      disabled={isInitializing || setupFailed}
                      accessibilityLabel={t('onboarding.landing.importOptically')}
                    />
                  ) : null}
                </View>
              </View>

              <LandingHero poseHeight={poseHeight} />

              <View className="gap-3 pb-8 pt-4">
                {isInitializing ? (
                  <View className="items-center gap-4">
                    {initPhase === 'migrating' ? (
                      <Text
                        className="text-center"
                        style={{
                          color: theme.colors.text.secondary,
                          fontSize: theme.typography.fontSize.sm,
                          lineHeight: theme.typography.fontSize.sm * 1.4,
                          paddingHorizontal: theme.size[4],
                        }}
                      >
                        {t('onboarding.landing.migratingPreamble')}
                      </Text>
                    ) : null}
                    <ActivityIndicator size="large" color={theme.colors.text.primary} />
                    <View className="items-center gap-1">
                      {initPhase === 'migrating' &&
                      initStep &&
                      initProgressTotal != null &&
                      initProgressTotal > 0 &&
                      initProgressCurrent != null ? (
                        <Text
                          className="text-center font-medium tabular-nums"
                          style={{
                            color: theme.colors.text.primary,
                            fontSize: theme.typography.fontSize.xl,
                          }}
                        >
                          {formatInteger(initProgressCurrent)} / {formatInteger(initProgressTotal)}
                        </Text>
                      ) : null}
                      <View style={{ height: theme.size.xs }} />
                      <Text
                        className="text-center"
                        style={{
                          color: theme.colors.text.primary,
                          fontSize: theme.typography.fontSize.lg,
                        }}
                      >
                        {getInitStatusText()}
                      </Text>
                    </View>
                  </View>
                ) : null}
                {!isInitializing && setupFailed ? (
                  <LandingSetupFailed onRetry={() => void reloadApp()} />
                ) : null}
                {!isInitializing && !setupFailed ? (
                  <>
                    <Button
                      label={t('onboarding.landing.skipSetup')}
                      variant="outline"
                      size="md"
                      width="full"
                      icon={ArrowRight}
                      iconPosition="right"
                      disabled={selectingFocus}
                      onPress={() => void handleSkipSetup()}
                      testID="onboarding-skip-setup"
                    />

                    <Text
                      accessibilityRole="header"
                      className="mt-3 text-center text-lg font-bold"
                      style={{ color: theme.colors.text.primary }}
                    >
                      {t('onboarding.landing.focusTitle')}
                    </Text>

                    <View className="gap-3">
                      {FOCUS_OPTIONS.map((option, index) => (
                        <FocusOptionCard
                          key={option.focus}
                          index={index}
                          title={t(option.titleKey)}
                          subtitle={t(option.subtitleKey)}
                          icon={option.icon}
                          testID={option.testID}
                          disabled={selectingFocus}
                          onPress={() => void handleSelectFocus(option.focus)}
                        />
                      ))}
                    </View>

                    <Text
                      className="text-center"
                      style={{
                        color: plated ? theme.colors.text.secondary : theme.colors.text.tertiary,
                        fontSize: theme.typography.fontSize.xs,
                      }}
                    >
                      {t('onboarding.landing.focusNote')}
                    </Text>

                    <View className="mt-2">
                      <Text
                        className="text-center"
                        style={{
                          color: theme.colors.text.tertiary,
                          fontSize: theme.typography.fontSize.xs,
                        }}
                      >
                        {t('onboarding.landing.termsAndPrivacy')}
                      </Text>

                      <Text
                        accessibilityRole="link"
                        onPress={async () => {
                          const url = websitePageUrl('/terms', i18n.language);
                          try {
                            await Linking.openURL(url);
                          } catch (e) {
                            console.error('Failed to open privacy link', e);
                          }
                        }}
                        className="mt-1 text-center"
                        style={{
                          color: theme.colors.accent.primary,
                          fontSize: theme.typography.fontSize.xs,
                          fontWeight: plated ? theme.typography.fontWeight.semibold : undefined,
                          textDecorationLine: 'underline',
                        }}
                      >
                        {t('onboarding.landing.viewTerms')}
                      </Text>

                      <Text
                        accessibilityRole="link"
                        onPress={async () => {
                          const url = websitePageUrl('/privacy', i18n.language);
                          try {
                            await Linking.openURL(url);
                          } catch (e) {
                            console.error('Failed to open privacy link', e);
                          }
                        }}
                        className="mt-2 text-center"
                        style={{
                          color: theme.colors.accent.primary,
                          fontSize: theme.typography.fontSize.xs,
                          fontWeight: plated ? theme.typography.fontWeight.semibold : undefined,
                          textDecorationLine: 'underline',
                        }}
                      >
                        {t('onboarding.landing.viewPrivacy')}
                      </Text>
                    </View>
                  </>
                ) : null}
              </View>
            </View>
          </ScrollView>
          {FadeIndicator}
        </View>
      </SafeAreaView>

      <BottomPopUpMenu
        visible={languageMenuVisible}
        onClose={() => setLanguageMenuVisible(false)}
        title={t('settings.basicSettings.language')}
        items={AVAILABLE_LANGUAGES.map((language) => ({
          icon: Languages,
          title: languageLabels[language] ?? language,
          description: language,
          selected: language === i18n.language,
          onPress: () => void handleLanguageChange(language),
        }))}
      />

      {/* eslint-disable-next-line local/no-sibling-modals -- independent landing actions */}
      <RestoreConfirmationModal
        visible={importModalVisible}
        onClose={() => setImportModalVisible(false)}
        onConfirm={handleImportConfirm}
        isLoading={loading}
        passphrase={decryptionPhrase}
        onPassphraseChange={setDecryptionPhrase}
        replacesData={false}
      />

      {/* eslint-disable-next-line local/no-sibling-modals */}
      <OpticalReceiveModal
        accept="database"
        onClose={() => setOpticalImportVisible(false)}
        visible={opticalImportVisible}
      />
    </ScreenLayout>
  );
}
