import { Apple, ChevronRight, Dumbbell, Heart, Languages, Ruler, Scale } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Text, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { CnfDatasetControls } from '@/components/settings/CnfDatasetControls';
import { HealthSyncPanel } from '@/components/settings/HealthSyncPanel';
import { SETTINGS } from '@/constants/settingDefinitions';
import {
  DEFAULT_FOOD_SEARCH_SOURCE,
  type EnergyUnit,
  isFoodSourceEnabled,
  setFoodSourceEnabled,
} from '@/constants/settings';
import { useSnackbar } from '@/context/SnackbarContext';
import { CatalogueTranslationService } from '@/database/services/CatalogueTranslationService';
import SettingsService from '@/database/services/SettingsService';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useSettings } from '@/hooks/useSettings';
import { useStorageSizeFormatter } from '@/hooks/useStorageSizeFormatter';
import { useTheme } from '@/hooks/useTheme';
import i18n, { AVAILABLE_LANGUAGES, EN_US, languageLabels } from '@/lang/lang';
import { CNF_DATASET } from '@/utils/cnf/cnfDataset';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';

import { ConfirmationModal } from './ConfirmationModal';
import { FullScreenModal } from './FullScreenModal';

type CatalogueKind = 'foods' | 'exercises';

const CATALOGUE_TRANSLATIONS = {
  foods: {
    translate: (locale: string) => CatalogueTranslationService.translateFoods(locale),
    titleKey: 'settings.basicSettings.translateFoods',
    subtitleKey: 'settings.basicSettings.translateFoodsSubtitle',
    messageKey: 'settings.basicSettings.translateFoodsMessage',
    doneKey: 'settings.basicSettings.translateFoodsDone',
    nothingKey: 'settings.basicSettings.translateFoodsNothing',
    failedKey: 'settings.basicSettings.translateFoodsFailed',
  },
  exercises: {
    translate: (locale: string) => CatalogueTranslationService.translateExercises(locale),
    titleKey: 'settings.basicSettings.translateExercises',
    subtitleKey: 'settings.basicSettings.translateExercisesSubtitle',
    messageKey: 'settings.basicSettings.translateExercisesMessage',
    doneKey: 'settings.basicSettings.translateExercisesDone',
    nothingKey: 'settings.basicSettings.translateExercisesNothing',
    failedKey: 'settings.basicSettings.translateExercisesFailed',
  },
} as const;

type BasicSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function BasicSettingsModal({ visible, onClose }: BasicSettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  const {
    units,
    connectHealthData: debouncedConnectHealthData,
    readHealthData: debouncedReadHealthData,
    writeHealthData: debouncedWriteHealthData,
    readHealthBodyMetrics,
    writeHealthBodyMetrics,
    readHealthNutrition,
    writeHealthNutrition,
    writeHealthWorkouts,
    foodSearchSource,
    language,
    flushAllPendingChanges,
    handleChange,
  } = useDebouncedSettings(500);

  const { energyUnit } = useSettings();
  const handleEnergyUnitChange = (next: EnergyUnit) => {
    void SettingsService.set(SETTINGS.energyUnit, next);
  };

  const [languageMenuVisible, setLanguageMenuVisible] = useState(false);
  const [translateConfirmVisible, setTranslateConfirmVisible] = useState(false);
  const [translateKind, setTranslateKind] = useState<CatalogueKind>('foods');
  const [isTranslating, setIsTranslating] = useState(false);
  const { showSnackbar } = useSnackbar();

  useEffect(() => {
    if (!visible) {
      inBackground(flushAllPendingChanges(), 'BasicSettingsModal.flushAllPendingChanges');
    }
  }, [visible, flushAllPendingChanges]);

  const hasUsdaApiKey = !!process.env.EXPO_PUBLIC_USDA_API_KEY;
  const formatStorageSize = useStorageSizeFormatter();

  const selectedFoodSources = foodSearchSource ?? DEFAULT_FOOD_SEARCH_SOURCE;
  const foodSourceItems = [
    {
      key: 'openfood',
      label: t('settings.basicSettings.foodSearchOpenFoodFacts'),
      subtitle: t('settings.basicSettings.foodSearchOpenFoodFactsDescription'),
      value: isFoodSourceEnabled(selectedFoodSources, 'openfood'),
      onValueChange: (value: boolean) =>
        handleChange(
          'foodSearchSource',
          setFoodSourceEnabled(selectedFoodSources, 'openfood', value)
        ),
    },
    {
      key: 'usda',
      label: t('settings.basicSettings.foodSearchUSDA'),
      subtitle: t(
        hasUsdaApiKey
          ? 'settings.basicSettings.foodSearchUSDADescription'
          : 'settings.basicSettings.foodSearchUSDAKeyRequired'
      ),
      value: hasUsdaApiKey && isFoodSourceEnabled(selectedFoodSources, 'usda'),
      disabled: !hasUsdaApiKey,
      onValueChange: (value: boolean) =>
        handleChange('foodSearchSource', setFoodSourceEnabled(selectedFoodSources, 'usda', value)),
    },
    {
      key: 'musclog',
      label: t('settings.basicSettings.foodSearchMusclog'),
      subtitle: t('settings.basicSettings.foodSearchMusclogDescription'),
      value: isFoodSourceEnabled(selectedFoodSources, 'musclog'),
      onValueChange: (value: boolean) =>
        handleChange(
          'foodSearchSource',
          setFoodSourceEnabled(selectedFoodSources, 'musclog', value)
        ),
    },
    {
      key: 'cnf',
      label: t('settings.basicSettings.foodSearchCnf'),
      subtitle: t('settings.basicSettings.foodSearchCnfDescription', {
        size: formatStorageSize(CNF_DATASET.bytes),
      }),
      value: isFoodSourceEnabled(selectedFoodSources, 'cnf'),
      onValueChange: (value: boolean) =>
        handleChange('foodSearchSource', setFoodSourceEnabled(selectedFoodSources, 'cnf', value)),
    },
  ];

  const currentLanguageLabel =
    languageLabels[language ?? EN_US] ?? language ?? t('untranslated.en-us');

  const languageMenuItems: BottomPopUpMenuItem[] = AVAILABLE_LANGUAGES.map((lang) => ({
    icon: Languages,
    selected: lang === (language ?? EN_US),
    title: languageLabels[lang] ?? lang,
    description: lang,
    onPress: () => {
      handleChange('language', lang);
      inBackground(i18n.changeLanguage(lang), 'BasicSettingsModal.i18n.changeLanguage');
    },
  }));

  const askToTranslate = (kind: CatalogueKind) => {
    setTranslateKind(kind);
    setTranslateConfirmVisible(true);
  };

  const handleTranslateCatalogue = async () => {
    const { translate, doneKey, nothingKey, failedKey } = CATALOGUE_TRANSLATIONS[translateKind];

    setIsTranslating(true);
    try {
      const total = await translate(language ?? EN_US);
      showSnackbar('success', total > 0 ? t(doneKey, { total }) : t(nothingKey));
    } catch (error) {
      handleError(error, `BasicSettingsModal.translate.${translateKind}`, {
        showSnackbar: false,
      });
      showSnackbar('error', t(failedKey));
    } finally {
      setIsTranslating(false);
    }
  };

  const unitsOptions = [
    {
      label: t('editFitnessDetails.imperial'),
      value: 'imperial',
      icon: (_selected: boolean, color: string) => <Scale size={theme.iconSize.md} color={color} />,
    },
    {
      label: t('editFitnessDetails.metric'),
      value: 'metric',
      icon: (_selected: boolean, color: string) => <Ruler size={theme.iconSize.md} color={color} />,
    },
  ];

  const energyUnitOptions = [
    { label: t('settings.basicSettings.energyUnitKcal'), value: 'kcal' },
    { label: t('settings.basicSettings.energyUnitKj'), value: 'kj' },
  ];

  const healthApp = t(
    Platform.OS === 'ios'
      ? 'settings.basicSettings.healthSync.appIos'
      : 'settings.basicSettings.healthSync.appAndroid'
  );
  const healthSyncText = (key: string) =>
    t(`settings.basicSettings.healthSync.${key}`, { app: healthApp });

  const healthSettingsItems = [
    {
      key: 'connect',
      label: t('settings.basicSettings.connectHealthData'),
      value: debouncedConnectHealthData,
      onValueChange: handleChange.bind(null, 'connectHealthData'),
    },
    ...(debouncedConnectHealthData
      ? [
          {
            key: 'read',
            label: t('settings.basicSettings.readHealthData'),
            value: debouncedReadHealthData,
            onValueChange: handleChange.bind(null, 'readHealthData'),
          },
          ...(debouncedReadHealthData
            ? [
                {
                  key: 'readBodyMetrics',
                  label: healthSyncText('readBodyMetrics'),
                  subtitle: healthSyncText('readBodyMetricsSubtitle'),
                  value: readHealthBodyMetrics,
                  onValueChange: handleChange.bind(null, 'readHealthBodyMetrics'),
                },
                {
                  key: 'readNutrition',
                  label: healthSyncText('readNutrition'),
                  subtitle: healthSyncText('readNutritionSubtitle'),
                  value: readHealthNutrition,
                  onValueChange: handleChange.bind(null, 'readHealthNutrition'),
                },
              ]
            : []),
          {
            key: 'write',
            label: t('settings.basicSettings.writeHealthData'),
            value: debouncedWriteHealthData,
            onValueChange: handleChange.bind(null, 'writeHealthData'),
          },
          ...(debouncedWriteHealthData
            ? [
                {
                  key: 'writeBodyMetrics',
                  label: healthSyncText('writeBodyMetrics'),
                  subtitle: healthSyncText('writeBodyMetricsSubtitle'),
                  value: writeHealthBodyMetrics,
                  onValueChange: handleChange.bind(null, 'writeHealthBodyMetrics'),
                },
                {
                  key: 'writeNutrition',
                  label: healthSyncText('writeNutrition'),
                  subtitle: healthSyncText('writeNutritionSubtitle'),
                  value: writeHealthNutrition,
                  onValueChange: handleChange.bind(null, 'writeHealthNutrition'),
                },
                {
                  key: 'writeWorkouts',
                  label: healthSyncText('writeWorkouts'),
                  subtitle: healthSyncText('writeWorkoutsSubtitle'),
                  value: writeHealthWorkouts,
                  onValueChange: handleChange.bind(null, 'writeHealthWorkouts'),
                },
              ]
            : []),
        ]
      : []),
  ];

  return (
    <FullScreenModal visible={visible} onClose={onClose} title={t('settings.basicSettings.title')}>
      <View className="gap-8 py-6">
        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-3 px-5 text-lg font-semibold text-text-primary">
            {t('editFitnessDetails.units')}
          </Text>
          <View className="gap-2">
            <SegmentedControl
              options={unitsOptions}
              value={units || 'metric'}
              onValueChange={(val) => handleChange('units', val as 'metric' | 'imperial')}
            />
          </View>
        </View>

        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-3 px-5 text-lg font-semibold text-text-primary">
            {t('settings.basicSettings.energyUnit')}
          </Text>
          <View className="gap-2">
            <SegmentedControl
              options={energyUnitOptions}
              value={energyUnit}
              onValueChange={(val) => handleEnergyUnitChange(val as EnergyUnit)}
            />
            <Text className="px-5 text-sm text-text-secondary">
              {t('settings.basicSettings.energyUnitHint')}
            </Text>
          </View>
        </View>

        <View style={{ marginHorizontal: theme.spacing.padding.base }}>
          <Text className="mb-3 px-5 text-lg font-semibold text-text-primary">
            {t('settings.basicSettings.foodSearchSource')}
          </Text>
          <Text className="mb-3 px-5 text-sm text-text-secondary">
            {t('settings.basicSettings.foodSearchLocalAlways')}
          </Text>
          <ToggleInput items={foodSourceItems} />
          {isFoodSourceEnabled(selectedFoodSources, 'cnf') ? <CnfDatasetControls /> : null}
        </View>

        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-3 px-5 text-lg font-semibold text-text-primary">
            {t('settings.basicSettings.localization')}
          </Text>
          <ListGroup>
            <SettingsCard
              title={t('settings.basicSettings.language')}
              subtitle={t('settings.basicSettings.languageSubtitle')}
              onPress={() => setLanguageMenuVisible(true)}
              icon={<Languages size={theme.iconSize.xl} color={theme.colors.text.primary} />}
              rightIcon={
                <View className="min-w-0 max-w-[45%] shrink flex-row items-center gap-2">
                  <Text
                    className="shrink text-sm font-medium"
                    style={{ color: theme.colors.accent.primary }}
                    numberOfLines={1}
                  >
                    {currentLanguageLabel}
                  </Text>
                  <ChevronIndicator
                    compact
                    icon={ChevronRight}
                    size={theme.iconSize.sm}
                    color={theme.colors.text.tertiary}
                  />
                </View>
              }
            />
            <SettingsCard
              title={t(CATALOGUE_TRANSLATIONS.foods.titleKey)}
              subtitle={t(CATALOGUE_TRANSLATIONS.foods.subtitleKey, {
                language: currentLanguageLabel,
              })}
              onPress={() => askToTranslate('foods')}
              icon={<Apple size={theme.iconSize.xl} color={theme.colors.text.primary} />}
            />
            <SettingsCard
              title={t(CATALOGUE_TRANSLATIONS.exercises.titleKey)}
              subtitle={t(CATALOGUE_TRANSLATIONS.exercises.subtitleKey, {
                language: currentLanguageLabel,
              })}
              onPress={() => askToTranslate('exercises')}
              icon={<Dumbbell size={theme.iconSize.xl} color={theme.colors.text.primary} />}
            />
          </ListGroup>
        </View>

        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-3 px-5 text-lg font-semibold text-text-primary">
            {t('settings.basicSettings.integrations')}
          </Text>

          <ToggleInput
            items={healthSettingsItems}
            header={
              <View
                className="border-b p-4"
                style={{
                  borderBottomColor: theme.colors.border.light,
                }}
              >
                <View className="mb-2 flex-row items-center gap-3">
                  <View
                    className="h-10 w-10 items-center justify-center rounded-full"
                    style={{ backgroundColor: theme.colors.background.alwaysWhite }}
                  >
                    <Heart
                      size={theme.iconSize.xl}
                      color={theme.colors.status.error}
                      fill={theme.colors.status.error}
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-text-primary">
                      {t('settings.basicSettings.healthData')}
                    </Text>
                    <Text className="text-xs text-text-secondary">
                      {t('settings.basicSettings.healthDataSubtitle')}
                    </Text>
                  </View>
                </View>
              </View>
            }
          />

          {debouncedConnectHealthData && Platform.OS !== 'web' ? (
            <>
              <Text className="mt-3 px-5 text-sm" style={{ color: theme.colors.text.secondary }}>
                {healthSyncText('scopesHint')}
              </Text>
              <HealthSyncPanel />
            </>
          ) : null}

          <Text
            className="mt-3 px-8 text-center text-xs"
            style={{ color: theme.colors.text.tertiary }}
          >
            {t('settings.basicSettings.healthDataPrivacy')}
          </Text>
        </View>
      </View>
      <BottomPopUpMenu
        visible={languageMenuVisible}
        onClose={() => setLanguageMenuVisible(false)}
        title={t('settings.basicSettings.language')}
        items={languageMenuItems}
      />
      <ConfirmationModal
        visible={translateConfirmVisible}
        onClose={() => setTranslateConfirmVisible(false)}
        onConfirm={handleTranslateCatalogue}
        title={t(CATALOGUE_TRANSLATIONS[translateKind].titleKey)}
        message={t(CATALOGUE_TRANSLATIONS[translateKind].messageKey, {
          language: currentLanguageLabel,
        })}
        confirmLabel={t('settings.basicSettings.translateCatalogueConfirm')}
        isLoading={isTranslating}
        scrollable
      />
    </FullScreenModal>
  );
}
