import { Button } from 'platework/src/components/Button';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import {
  PREMIUM_NOTICES,
  premiumNoticeCopy,
  type PremiumNoticeTone,
} from '@/components/premium/premiumNotices';
import type { UsePremium } from '@/hooks/usePremium';
import { useTheme } from '@/hooks/useTheme';
import type { Theme } from '@/theme';
import { MINIMUM_CLOUD_AI_AGE } from '@/utils/ageGate';
import { inBackground } from '@/utils/inBackground';
import type { PremiumBusyLine } from '@/utils/premium/premiumActivity';
import type { PremiumNotice } from '@/utils/premium/premiumUiState';

export const PREMIUM_BUSY_KEYS: Record<PremiumBusyLine, string> = {
  store: 'premium.progress.store',
  confirming: 'premium.progress.confirming',
  slow: 'premium.progress.slow',
  reset: 'premium.progress.reset',
  toggle: 'premium.progress.toggle',
};

function toneColor(tone: PremiumNoticeTone, theme: Theme): string {
  switch (tone) {
    case 'error':
      return theme.colors.status.error;
    case 'warning':
      return theme.colors.status.warning;
    case 'info':
      return theme.colors.text.secondary;
  }
}

export function PremiumNoticeBox({
  notice,
  renewal,
}: {
  notice: PremiumNotice;
  renewal: string | null;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { key, params } = premiumNoticeCopy(notice, renewal);
  const color = toneColor(PREMIUM_NOTICES[notice].tone, theme);

  return (
    <SkinBox
      nested
      className="rounded-control border-l-4 p-3"
      style={{
        borderColor: color,
        borderLeftWidth: 4,
        backgroundColor: theme.colors.background.ink10,
      }}
    >
      <Text style={{ color, fontSize: theme.typography.fontSize.sm }}>
        {params ? t(key, params) : t(key)}
      </Text>
    </SkinBox>
  );
}

export function PremiumBusyRow({ line }: { line: PremiumBusyLine }) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View
      className="flex-row items-center gap-3"
      role="status"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <ActivityIndicator color={theme.colors.accent.primary} />
      <Text
        className="min-w-0 flex-1"
        style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
      >
        {t(PREMIUM_BUSY_KEYS[line])}
      </Text>
    </View>
  );
}

export function PremiumBusyOverlay({ line }: { line: PremiumBusyLine }) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <SkinBox
      className="items-center gap-3 rounded-card px-6 py-5"
      role="status"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ backgroundColor: theme.colors.background.card }}
    >
      <ActivityIndicator size="large" color={theme.colors.accent.primary} />
      <Text
        className="text-center"
        style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.sm }}
      >
        {t(PREMIUM_BUSY_KEYS[line])}
      </Text>
    </SkinBox>
  );
}

export function PremiumRestoreButton({ premium }: { premium: UsePremium }) {
  const { t } = useTranslation();

  return (
    <Button
      label={t('premium.restore')}
      variant="accent"
      width="full"
      disabled={premium.busy}
      loading={premium.busy ? premium.activity?.kind === 'restore' : undefined}
      onPress={() => {
        inBackground(premium.restore(), 'PremiumModal.premium.restore');
      }}
    />
  );
}

export function PremiumUnderAge() {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <Text
      accessibilityRole="alert"
      className="text-center"
      style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
    >
      {t('common.ageGate.cloudAi', { age: MINIMUM_CLOUD_AI_AGE })}
    </Text>
  );
}
