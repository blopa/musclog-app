import i18n from '@/lang/lang';
import { toTranslate } from '@/utils/translate';

import { describeAiError } from './aiErrors';
import { showSnackbar } from './snackbarService';

const NOTICE_COOLDOWN_MS = 5000;
let lastNoticeAt = 0;
let heldNotices = 0;

export function holdAiErrorNotices(): () => void {
  heldNotices += 1;
  let released = false;

  return () => {
    if (released) {
      return;
    }

    released = true;
    heldNotices -= 1;
  };
}

export function notifyUserFacingAiError(error: unknown, now: number = Date.now()): void {
  const message = describeAiError(error, toTranslate(i18n.t));
  if (!message || heldNotices > 0 || now - lastNoticeAt < NOTICE_COOLDOWN_MS) {
    return;
  }

  lastNoticeAt = now;
  showSnackbar('error', message);
}

export function resetAiErrorNoticeCooldown(): void {
  lastNoticeAt = 0;
}
