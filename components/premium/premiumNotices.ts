import type { PremiumNotice } from '@/utils/premium/premiumUiState';

export type PremiumNoticeTone = 'info' | 'warning' | 'error';

export const PREMIUM_NOTICES: Record<PremiumNotice, { key: string; tone: PremiumNoticeTone }> = {
  offline: { key: 'premium.notice.offline', tone: 'warning' },
  purchase_cancelled: { key: 'premium.notice.purchase_cancelled', tone: 'info' },
  purchase_failed: { key: 'premium.notice.purchase_failed', tone: 'error' },
  restore_nothing: { key: 'premium.notice.restore_nothing', tone: 'info' },
  confirming: { key: 'premium.notice.confirming', tone: 'info' },
  removed: { key: 'premium.notice.removed', tone: 'warning' },
  revoked: { key: 'premium.notice.revoked', tone: 'warning' },
  revoked_cloud: { key: 'premium.notice.revoked_cloud', tone: 'warning' },
  exhausted: { key: 'premium.notice.exhausted', tone: 'warning' },
  at_capacity: { key: 'premium.notice.at_capacity', tone: 'info' },
  unavailable: { key: 'premium.notice.unavailable', tone: 'error' },
  not_accepting: { key: 'premium.notice.not_accepting', tone: 'info' },
  not_available: { key: 'premium.notice.not_available', tone: 'info' },
  warning80: { key: 'premium.notice.warning80', tone: 'warning' },
};

export function premiumNoticeCopy(
  notice: PremiumNotice,
  renewalDate: string | null
): { key: string; params?: { date: string } } {
  if (notice !== 'exhausted') {
    return { key: PREMIUM_NOTICES[notice].key };
  }

  return renewalDate
    ? { key: PREMIUM_NOTICES.exhausted.key, params: { date: renewalDate } }
    : { key: 'premium.notice.exhaustedNoDate' };
}
