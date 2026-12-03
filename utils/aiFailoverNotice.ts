import i18n from '@/lang/lang';

import { onFailoverUsed } from './aiFailover';
import { showSnackbar } from './snackbarService';

let stopListening: (() => void) | null = null;

export function ensureFailoverNotice(): void {
  if (stopListening) {
    return;
  }

  stopListening = onFailoverUsed((from, to) => {
    const name = (provider: string) =>
      i18n.t(`settings.aiSettings.order.providers.${provider}`) as string;
    showSnackbar(
      'success',
      i18n.t('settings.aiSettings.fallback.used', { from: name(from), to: name(to) }) as string
    );
  });
}
