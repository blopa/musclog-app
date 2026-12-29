import { formatAppRoundedDecimal } from 'platework/src/utils/formatAppNumber';

import type { Units } from '@/constants/settings';
import i18n from '@/lang/lang';
import { gramsToDisplay } from '@/utils/unitConversion';

export function per100gDisplayAmount(
  units: Units,
  language: string = i18n.resolvedLanguage ?? i18n.language
): string {
  if (units !== 'imperial') {
    return formatAppRoundedDecimal(language, 100, 0);
  }

  return formatAppRoundedDecimal(language, gramsToDisplay(100, units), 1);
}
