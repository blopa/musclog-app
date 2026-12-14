import { useRouter } from 'expo-router';
import { Bot, Download, type LucideIcon, ScanLine, Settings2, Zap } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Linking,
  ScrollView,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useHasCamera } from '@/components/CameraView';
import { CenteredModal } from '@/components/modals/CenteredModal';
import { OpticalReceiveModal } from '@/components/modals/OpticalReceiveModal';
import { LandingHero } from '@/components/onboarding/LandingHero';
import { ScreenLayout } from '@/components/ScreenLayout';
import { PlatedKey } from '@/components/skin/PlatedKey';
import { Button } from '@/components/theme/Button';
import { TextInput } from '@/components/theme/TextInput';
import { ThemedActivityIndicator } from '@/components/theme/ThemedActivityIndicator';
import { useSnackbar } from '@/context/SnackbarContext';
import { seedDevData } from '@/database/seeders/dev';
import { seedProductionData } from '@/database/seeders/prod';
import { verifyDatabaseTables } from '@/database/verify';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import { useScrollFade } from '@/hooks/useScrollFade';
import { useTheme } from '@/hooks/useTheme';
import { isProduction } from '@/utils/app';
import {
  importDatabase,
  shouldSeedDevData,
  shouldSeedLayoutAuditData,
  shouldSeedRecipeScreenshotData,
} from '@/utils/file';
import { handleError } from '@/utils/handleError';
import { aiSetupRoute } from '@/utils/onboardingRoutes';
import { setOnboardingCompleted } from '@/utils/onboardingService';
import { isPlated, type ToneName } from '@/utils/skin';
import { websitePageUrl } from '@/utils/websiteUrl';

const LANDING_POSE_MAX_HEIGHT = 152;
const LANDING_RESERVED_HEIGHT = 672;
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

type SetupOptionProps = {
  label: string;
  labelAccessory?: string;
  note: string;
  icon: LucideIcon;
  variant: 'gradientCta' | 'outline';
  onPress: () => void;
};

function SetupOption({ label, labelAccessory, note, icon, variant, onPress }: SetupOptionProps) {
  const theme = useTheme();

  return (
    <>
      <Button
        label={label}
        labelAccessory={labelAccessory}
        onPress={onPress}
        icon={icon}
        iconPosition="left"
        variant={variant}
        size="md"
        width="full"
      />
      <Text
        className="text-center"
        style={{
          color: isPlated(theme.skin) ? theme.colors.text.secondary : theme.colors.text.tertiary,
          fontSize: theme.typography.fontSize.xs,
        }}
      >
        {note}
      </Text>
    </>
  );
}

export default function LandingScreen() {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const { t, i18n } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const router = useRouter();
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
  const [initPhase, setInitPhase] = useState<'seeding' | 'migrating' | null>(null);
  const [initStep, setInitStep] = useState<string | null>(null);
  const [initProgressCurrent, setInitProgressCurrent] = useState<number | null>(null);
  const [initProgressTotal, setInitProgressTotal] = useState<number | null>(null);

  const [importModalVisible, setImportModalVisible] = useState(false);
  const [opticalImportVisible, setOpticalImportVisible] = useState(false);
  const hasCamera = useHasCamera();
  const [decryptionPhrase, setDecryptionPhrase] = useState('');
  const [loading, setLoading] = useState(false);
  useKeepScreenAwake('onboarding-import', loading);
  const { showSnackbar } = useSnackbar();
  const { scrollProps, FadeIndicator } = useScrollFade();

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

  const handleImportConfirm = useCallback(async () => {
    setLoading(true);
    try {
      const imported = await importDatabase(decryptionPhrase || undefined);
      if (!imported) {
        return;
      }

      await setOnboardingCompleted(undefined, { markAnnouncementsSeen: false });
      setImportModalVisible(false);
      setDecryptionPhrase('');
      showSnackbar('success', t('settings.advancedSettings.importSuccessMessage'));
      router.replace('/app');
    } catch (err) {
      console.error('Import failed:', err);
      showSnackbar('error', t('settings.advancedSettings.importFailedMessage'));
    } finally {
      setLoading(false);
    }
  }, [decryptionPhrase, router, showSnackbar, t]);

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
                className="flex-row items-center justify-end gap-2"
                style={{ height: theme.size['12'] }}
              >
                <LandingActionKey
                  icon={Download}
                  tone="cyan"
                  onPress={() => setImportModalVisible(true)}
                  disabled={isInitializing}
                  accessibilityLabel={t('onboarding.landing.importData')}
                />
                {hasCamera ? (
                  <LandingActionKey
                    icon={ScanLine}
                    tone="lilac"
                    onPress={() => setOpticalImportVisible(true)}
                    disabled={isInitializing}
                    accessibilityLabel={t('onboarding.landing.importOptically')}
                  />
                ) : null}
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
                    <ThemedActivityIndicator size="large" color={theme.colors.text.primary} />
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
                ) : (
                  <>
                    <SetupOption
                      label={t('onboarding.landing.personalizedSetup')}
                      labelAccessory={t('onboarding.landing.personalizedSetupSteps')}
                      note={t('onboarding.landing.personalizedSetupSubtitle')}
                      icon={Settings2}
                      variant="gradientCta"
                      onPress={() => router.navigate('/app/onboarding/personalized-preferences')}
                    />
                    <SetupOption
                      label={t('onboarding.landing.quickSetup')}
                      labelAccessory={t('onboarding.landing.quickSetupSteps')}
                      note={t('onboarding.landing.quickSetupSubtitle')}
                      icon={Zap}
                      variant="outline"
                      onPress={() => router.navigate('/app/onboarding/quick-preferences')}
                    />
                    <SetupOption
                      label={t('onboarding.landing.aiSetup')}
                      note={t('onboarding.landing.aiSetupSubtitle')}
                      icon={Bot}
                      variant="outline"
                      onPress={() => router.navigate(aiSetupRoute('setup', 'onboarding') as never)}
                    />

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
                )}
              </View>
            </View>
          </ScrollView>
          {FadeIndicator}
        </View>
      </SafeAreaView>

      <CenteredModal
        visible={importModalVisible}
        onClose={() => {
          if (loading) {
            return;
          }

          setImportModalVisible(false);
          setDecryptionPhrase('');
        }}
        title={t('settings.advancedSettings.confirmImport')}
        subtitle={t('settings.advancedSettings.importConfirmationSubtitle')}
        footer={
          <View className="flex-row" style={{ gap: theme.spacing.gap.md }}>
            <Button
              label={t('common.cancel')}
              variant="outline"
              size="sm"
              width="flex-1"
              onPress={() => {
                setImportModalVisible(false);
                setDecryptionPhrase('');
              }}
              disabled={loading}
            />
            <Button
              label={t('common.confirm')}
              variant="accent"
              size="sm"
              width="flex-1"
              onPress={handleImportConfirm}
              disabled={loading}
              loading={loading}
            />
          </View>
        }
      >
        <View className="gap-4">
          <TextInput
            label={t(
              'settings.advancedSettings.enterDecryptionPhrase',
              'Enter Decryption Phrase (Optional)'
            )}
            value={decryptionPhrase}
            onChangeText={setDecryptionPhrase}
            placeholder={t(
              'settings.advancedSettings.decryptionPhrasePlaceholder',
              'Leave empty if no encryption was used'
            )}
            secureTextEntry
          />
        </View>
      </CenteredModal>

      {/* eslint-disable-next-line local/no-sibling-modals */}
      <OpticalReceiveModal
        accept="database"
        onClose={() => setOpticalImportVisible(false)}
        visible={opticalImportVisible}
      />
    </ScreenLayout>
  );
}
