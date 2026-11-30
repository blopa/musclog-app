import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Text, View } from 'react-native';

import { LoggyPose, useLoggyVisible } from '@/components/LoggyPose';
import { FullScreenModal } from '@/components/modals/FullScreenModal';
import { SupporterBadge } from '@/components/supporter/SupporterBadge';
import { SupporterMark } from '@/components/supporter/SupporterMark';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { SUPPORT_EMAIL } from '@/constants/misc';
import { SUPPORTER_PRODUCT_IDS } from '@/constants/supporter';
import { useSnackbar } from '@/context/SnackbarContext';
import { type SupporterWork, useSupporter } from '@/hooks/useSupporter';
import { useTheme } from '@/hooks/useTheme';
import type { SupporterNotice } from '@/services/supporter/supporterActions';
import { PREMIUM_PRIVACY_PATH, PREMIUM_TERMS_PATH } from '@/utils/premium/premiumLinks';
import { websitePageUrl } from '@/utils/websiteUrl';

/** `load_failed` is a failed price lookup: nothing was bought or restored. */
type Message = SupporterNotice | 'load_failed';

/** One whole key per message, so the translation check sees each string. */
export const SUPPORTER_MESSAGE_KEYS: Record<Message, string> = {
  thank_you: 'supporter.notice.thank_you',
  restored: 'supporter.notice.restored',
  nothing_found: 'supporter.notice.nothing_found',
  pending: 'supporter.notice.pending',
  network: 'supporter.notice.network',
  not_allowed: 'supporter.notice.not_allowed',
  not_available: 'supporter.notice.not_available',
  device_key: 'supporter.notice.device_key',
  failed: 'supporter.notice.failed',
  restore_failed: 'supporter.notice.restore_failed',
  load_failed: 'supporter.notice.load_failed',
};

const WORKING_KEYS: Record<SupporterWork, string> = {
  purchase: 'supporter.working.purchase',
  restore: 'supporter.working.restore',
};

/** Failures that trying again may fix. */
const RETRYABLE: ReadonlySet<Message> = new Set(['network', 'not_available', 'load_failed']);

type SupporterModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function SupporterModal({ visible, onClose }: SupporterModalProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const loggyVisible = useLoggyVisible();
  const supporter = useSupporter({ load: visible });
  const { record, selling, offer, notice, busy, working, buying } = supporter;
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const celebrating = notice === 'thank_you' || notice === 'restored';
  const awaiting = record.pending?.awaitingApproval ? record.pending.productId : null;
  let offerProblem: Message | null = null;

  if (offer.status === 'error' && offer.failure !== 'cancelled' && offer.failure !== 'busy') {
    offerProblem = offer.failure === 'failed' ? 'load_failed' : offer.failure;
  }

  // The last action's message wins over the one about opening the screen; a pending payment is
  // shown from the record, so it is still there the next time.
  let message: Message | null = notice ?? offerProblem;

  if (awaiting && (message === null || message === 'pending')) {
    message = 'pending';
  }

  const secondary = {
    color: theme.colors.text.secondary,
    fontSize: theme.typography.fontSize.sm,
  };

  /** Android changes the icon only once the app is left: say so, as a theme pick does. */
  const sayWhenIconWaits = async (action: Promise<boolean>) => {
    if (await action) {
      showSnackbar('success', t('settings.theme.iconAppliesLater'));
    }
  };

  const openPage = (path: string) => {
    Linking.openURL(websitePageUrl(path, locale)).catch(() =>
      showSnackbar('error', t('settings.helpAndFeedback.openFailed'))
    );
  };

  const renderMessage = () => {
    if (!message) {
      return null;
    }

    return (
      <View
        className="gap-2 rounded-control p-3"
        role="status"
        accessibilityLiveRegion="polite"
        style={{ backgroundColor: theme.colors.background.ink10 }}
      >
        <Text
          className="text-center"
          style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.sm }}
        >
          {t(SUPPORTER_MESSAGE_KEYS[message], { email: SUPPORT_EMAIL })}
        </Text>
        {RETRYABLE.has(message) && offer.status === 'error' ? (
          <TextButton
            label={t('common.tryAgain')}
            align="center"
            disabled={busy}
            onPress={() => {
              void supporter.retry();
            }}
          />
        ) : null}
      </View>
    );
  };

  const renderAmounts = () => {
    if (offer.status === 'loading') {
      return (
        <View className="flex-row items-center justify-center gap-3 py-3">
          <ActivityIndicator color={theme.colors.accent.primary} />
          <Text style={secondary}>{t('supporter.loading')}</Text>
        </View>
      );
    }

    if (offer.status !== 'ready') {
      return null;
    }

    return (
      <View className="gap-3">
        {SUPPORTER_PRODUCT_IDS.map((productId) => {
          const found = offer.offers.find((candidate) => candidate.productId === productId);

          if (!found) {
            return null;
          }

          const bought = record.products.includes(productId);

          return (
            <Button
              key={productId}
              label={
                bought
                  ? t('supporter.bought', { price: found.priceString })
                  : t('supporter.buy', { price: found.priceString })
              }
              icon={bought ? Check : undefined}
              variant={bought ? 'outline' : 'accent'}
              size="lg"
              width="full"
              disabled={bought || busy || awaiting === productId}
              loading={buying === productId}
              onPress={() => {
                void sayWhenIconWaits(supporter.buy(productId));
              }}
            />
          );
        })}
      </View>
    );
  };

  return (
    <FullScreenModal visible={visible} onClose={onClose} title={t('supporter.title')}>
      <View className="gap-6 px-5 pb-8 pt-4">
        <View className="items-center gap-4">
          {celebrating && loggyVisible ? (
            <LoggyPose pose="celebrating" height={150} />
          ) : (
            <SupporterMark size={104} />
          )}
          <Text
            accessibilityRole="header"
            className="text-center font-bold"
            style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize['2xl'] }}
          >
            {t('supporter.headline')}
          </Text>
          {record.owned ? (
            <SupporterBadge />
          ) : (
            <Text
              className="text-center"
              style={{
                color: theme.colors.text.secondary,
                fontSize: theme.typography.fontSize.base,
              }}
            >
              {t('supporter.note')}
            </Text>
          )}
        </View>

        {renderMessage()}

        {record.owned ? (
          <ToggleInput
            items={[
              {
                key: 'supporter-icon-badge',
                label: t('supporter.iconToggle'),
                value: record.iconBadge,
                disabled: busy,
                onValueChange: (on: boolean) => {
                  void sayWhenIconWaits(supporter.setIconBadge(on));
                },
              },
            ]}
          />
        ) : null}

        {/* Without prices there is nothing to pick: the message above says why. */}
        {selling && offer.status !== 'error' ? (
          <View className="gap-4">
            <Text
              style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.base }}
            >
              {t('supporter.explanation')}
            </Text>
            {renderAmounts()}
          </View>
        ) : null}

        <View className="gap-3">
          {working ? (
            <View
              className="flex-row items-center justify-center gap-3"
              role="status"
              accessibilityLiveRegion="polite"
            >
              <ActivityIndicator color={theme.colors.accent.primary} />
              <Text className="min-w-0 shrink" style={secondary}>
                {t(WORKING_KEYS[working])}
              </Text>
            </View>
          ) : null}
          <Button
            label={t('supporter.restore')}
            variant="outline"
            width="full"
            disabled={busy}
            loading={working === 'restore'}
            onPress={() => {
              void sayWhenIconWaits(supporter.restore());
            }}
          />
        </View>

        <View className="gap-3">
          <Text style={secondary}>{t('supporter.notIron')}</Text>
          <Text style={secondary}>{t('supporter.storeAccount')}</Text>
          <Text style={secondary}>{t('supporter.noPressure')}</Text>
          <View className="flex-row flex-wrap gap-4">
            <TextButton label={t('supporter.terms')} onPress={() => openPage(PREMIUM_TERMS_PATH)} />
            <TextButton
              label={t('supporter.privacy')}
              onPress={() => openPage(PREMIUM_PRIVACY_PATH)}
            />
          </View>
        </View>
      </View>
    </FullScreenModal>
  );
}
