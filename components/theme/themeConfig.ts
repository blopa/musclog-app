import type { FontLoader, ThemeConfig } from 'platework/src/config/types';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/hooks/useTheme';
import { selectionHaptic, toggleHaptic } from '@/utils/feedbackHaptics';
import { formatAppDecimal, formatAppInteger } from '@/utils/formatAppNumber';
import { isPlated } from '@/utils/skin';

// Required at first use, not at import: the flat components import `useTheme`, which
// leads back to the provider that reads this file.
const flatOverrides = (): ThemeConfig['overrides'] => require('./flat').FLAT_OVERRIDES;

// Also at first use: `expo-font` needs the native module core, which nothing that only reads
// a colour should have to load.
const expoFont = (): FontLoader => require('platework/expo').expoFontLoader;

const FONT_LOADER: FontLoader = {
  isLoaded: (family) => expoFont().isLoaded(family),
  load: (family) => expoFont().load(family),
};

/** What `platework` takes from Musclog: its copy, haptics, numbers, font and flat look. */
export function useAppThemeConfig(): ThemeConfig {
  const { skin } = useTheme();
  const { t, i18n } = useTranslation();
  const locale = i18n?.resolvedLanguage ?? i18n?.language ?? 'en-US';
  const flat = !isPlated(skin);

  return useMemo(
    () => ({
      overrides: flat ? flatOverrides() : undefined,
      // Getters, so a key is only translated when a component draws it.
      labels: {
        get add() {
          return t('common.a11y.add');
        },
        get back() {
          return t('common.back');
        },
        get decrease() {
          return t('common.a11y.decrease');
        },
        get decreaseValue() {
          return t('common.decreaseValue');
        },
        get deleteItem() {
          return t('optionsSelector.deleteExercise');
        },
        get deleteItems() {
          return t('optionsSelector.deleteExercises');
        },
        get done() {
          return t('optionsSelector.done');
        },
        get edit() {
          return t('optionsSelector.edit');
        },
        get hideValue() {
          return t('common.a11y.hideValue');
        },
        get increase() {
          return t('common.a11y.increase');
        },
        get increaseValue() {
          return t('common.increaseValue');
        },
        get link() {
          return t('optionsSelector.link');
        },
        get loading() {
          return t('common.loading');
        },
        get moreOptions() {
          return t('common.a11y.moreOptions');
        },
        get moveDown() {
          return t('common.a11y.moveDown');
        },
        get moveUp() {
          return t('common.a11y.moveUp');
        },
        get notes() {
          return t('workoutDetail.notes');
        },
        get showValue() {
          return t('common.a11y.showValue');
        },
        get tryAgain() {
          return t('common.tryAgain');
        },
        get unlink() {
          return t('optionsSelector.unlink');
        },
      },
      haptics: { selection: selectionHaptic, toggle: toggleHaptic },
      numberFormat: {
        locale,
        formatInteger: (value, options) => formatAppInteger(locale, value, options),
        formatDecimal: (value, maxFractionDigits, options) =>
          formatAppDecimal(locale, value, maxFractionDigits, options),
      },
      fontLoader: FONT_LOADER,
    }),
    [flat, locale, t]
  );
}
