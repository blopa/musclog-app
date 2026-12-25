import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import {
  buildShareLink,
  type ShareLink,
  type ShareLinkTarget,
} from '@/database/share/buildShareLink';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useNativeShareText } from '@/hooks/useNativeShareText';
import { useSettings } from '@/hooks/useSettings';
import { handleError } from '@/utils/handleError';
import { MusclogShareError } from '@/utils/share/shareEnvelope';

export function useShareLink() {
  const { t } = useTranslation();
  const { shareText } = useNativeShareText();
  const { showSnackbar } = useSnackbar();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { intuitiveEatingMode } = useSettings();

  const headline = useCallback(
    ({ envelope }: ShareLink): string => {
      if (envelope.kind === 'meal') {
        if (intuitiveEatingMode) {
          return envelope.summary.name;
        }

        return t('food.shareLink.mealHeadline', {
          energy: formatEnergyWithUnit(envelope.summary.totals.calories),
          name: envelope.summary.name,
        });
      }

      return envelope.summary.brand
        ? t('food.shareLink.foodWithBrand', {
            brand: envelope.summary.brand,
            name: envelope.summary.name,
          })
        : envelope.summary.name;
    },
    [formatEnergyWithUnit, intuitiveEatingMode, t]
  );

  const linkLines = useCallback(
    (link: ShareLink) => ['', t('food.shareLink.openIn'), link.url],
    [t]
  );

  const shareLink = useCallback(
    async (target: ShareLinkTarget) => {
      try {
        const link = await buildShareLink(target);
        if (!link) {
          showSnackbar('error', t('food.shareLink.tooLarge'));
          return;
        }

        await shareText([headline(link), ...linkLines(link)].join('\n'), {
          title: link.envelope.summary.name,
        });
      } catch (error) {
        if (error instanceof MusclogShareError && error.code === 'no-ingredients') {
          showSnackbar('error', t('opticalTransfer.share.noIngredients'));
          return;
        }

        handleError(error, 'useShareLink.shareLink', {
          snackbarMessage: t('errors.somethingWentWrong'),
        });
      }
    },
    [headline, linkLines, shareText, showSnackbar, t]
  );

  const shareLinkLines = useCallback(
    async (target: ShareLinkTarget): Promise<string[]> => {
      try {
        const link = await buildShareLink(target);
        return link ? linkLines(link) : [];
      } catch (error) {
        if (!(error instanceof MusclogShareError && error.code === 'no-ingredients')) {
          handleError(error, 'useShareLink.shareLinkLines', { showSnackbar: false });
        }

        return [];
      }
    },
    [linkLines]
  );

  return { shareLink, shareLinkLines };
}
