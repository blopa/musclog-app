import type { FontErrorHandler, FontLoader, ThemeConfig } from 'platework/src/config/types';
import { FLAT_OVERRIDES } from 'platework/src/flat/flatOverrides';
import { isPlated, type Skin } from 'platework/src/theme/skin';
import { formatAppDecimal, formatAppInteger } from 'platework/src/utils/formatAppNumber';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { chipRowScrollView } from '@/components/theme/chipRowScrollView';
import { selectionHaptic, toggleHaptic } from '@/utils/feedbackHaptics';

// Required at first use: `expo-font` needs the native module core and `handleError` the database,
// which nothing that only reads a colour should have to load.
const expoFont = (): FontLoader => require('platework/expo').expoFontLoader;
const errorReporting = (): typeof import('@/utils/handleError') => require('@/utils/handleError');

const FONT_LOADER: FontLoader = {
  isLoaded: (family) => expoFont().isLoaded(family),
  load: (family) => expoFont().load(family),
};

const reportFontError: FontErrorHandler = (error) =>
  errorReporting().handleError(error, 'displayFont.load', { showSnackbar: false });

const PLATED_OVERRIDES: ThemeConfig['overrides'] = {
  get 'ChipScroller.ScrollView'() {
    return chipRowScrollView();
  },
};

const FLAT_APP_OVERRIDES = Object.defineProperties(
  {
    get 'ChipScroller.ScrollView'() {
      return chipRowScrollView();
    },
  },
  Object.getOwnPropertyDescriptors(FLAT_OVERRIDES)
) as ThemeConfig['overrides'];

export function useAppThemeConfig(skin: Skin): ThemeConfig {
  const { t, i18n } = useTranslation();
  const locale = i18n?.resolvedLanguage ?? i18n?.language ?? 'en-US';
  const flat = !isPlated(skin);

  return useMemo(
    () => ({
      overrides: flat ? FLAT_APP_OVERRIDES : PLATED_OVERRIDES,
      labels: {
        get add() {
          return t('common.a11y.add');
        },
        get back() {
          return t('common.back');
        },
        get cancel() {
          return t('common.cancel');
        },
        get close() {
          return t('common.close');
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
        get dismiss() {
          return t('common.a11y.dismiss');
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
        get nextMonth() {
          return t('common.a11y.nextMonth');
        },
        get notes() {
          return t('workoutDetail.notes');
        },
        get previousMonth() {
          return t('common.a11y.previousMonth');
        },
        get scrollDown() {
          return t('common.a11y.scrollDown');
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
      onFontError: reportFontError,
    }),
    [flat, locale, t]
  );
}
