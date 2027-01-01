import { Apple, ChevronRight, Dumbbell, Languages, Ruler, Scale } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { ListGroup } from 'platework/src/components/ListGroup';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUpMenu, type BottomPopUpMenuItem } from '@/components/BottomPopUpMenu';
import { SETTINGS } from '@/constants/settingDefinitions';
import { type EnergyUnit } from '@/constants/settings';
import { useSnackbar } from '@/context/SnackbarContext';
import { CatalogueTranslationService } from '@/database/services/CatalogueTranslationService';
import SettingsService from '@/database/services/SettingsService';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import i18n, { AVAILABLE_LANGUAGES, EN_US, languageLabels } from '@/lang/lang';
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

  const { units, language, flushAllPendingChanges, handleChange } = useDebouncedSettings(500);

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

  return (
    <FullScreenModal visible={visible} onClose={onClose} title={t('settings.basicSettings.title')}>
      <View className="gap-8 py-6">
        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-3 px-1 text-lg font-semibold text-text-primary">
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
          <Text className="mb-3 px-1 text-lg font-semibold text-text-primary">
            {t('settings.basicSettings.energyUnit')}
          </Text>
          <View className="gap-2">
            <SegmentedControl
              options={energyUnitOptions}
              value={energyUnit}
              onValueChange={(val) => handleEnergyUnitChange(val as EnergyUnit)}
            />
            <Text className="px-1 text-sm text-text-secondary">
              {t('settings.basicSettings.energyUnitHint')}
            </Text>
          </View>
        </View>

        <View
          style={{
            marginHorizontal: theme.spacing.padding.base,
          }}
        >
          <Text className="mb-3 px-1 text-lg font-semibold text-text-primary">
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
