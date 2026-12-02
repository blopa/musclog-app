import { modalOrphanModule } from '@/modules/modal-orphan';
import { getCurrentRoute } from '@/utils/currentRoute';
import { handleError } from '@/utils/handleError';
import { reportModalEvent } from '@/utils/modalTelemetry';
import { presentedModals } from '@/utils/presentedModals';

export const ORPHAN_SETTLE_MS = 2000;
export const ORPHAN_CONFIRM_MS = 1000;
export const ORPHAN_MAX_ROUNDS = 3;

let generation = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const isCurrent = (mine: number) => mine === generation && presentedModals.presentedCount() === 0;

async function inspect(mine: number, round: number): Promise<void> {
  const native = modalOrphanModule;
  if (!native || !isCurrent(mine)) {
    return;
  }

  const first = await native.findOrphan();
  if (!first) {
    return;
  }

  await sleep(ORPHAN_CONFIRM_MS);
  if (!isCurrent(mine)) {
    return;
  }

  const second = await native.findOrphan();
  if (!second || second.id !== first.id || !isCurrent(mine)) {
    return;
  }

  const healed = await native.dismissOrphan(second.id);
  reportModalEvent('ios-modal-orphaned', healed ? 'healed' : 'not-healed', {
    route: getCurrentRoute(),
    contentViews: String(second.contentViews),
    depth: String(second.depth),
    round: String(round),
  });

  if (healed && round + 1 < ORPHAN_MAX_ROUNDS) {
    await sleep(ORPHAN_CONFIRM_MS);
    await inspect(mine, round + 1);
  }
}

export function cancelOrphanCheck(): void {
  generation += 1;
  clearTimeout(timer);
  timer = undefined;
}

export function scheduleOrphanCheck(): void {
  if (!modalOrphanModule) {
    return;
  }

  cancelOrphanCheck();

  const mine = generation;
  timer = setTimeout(() => {
    timer = undefined;
    inspect(mine, 0).catch((error) => {
      void handleError(error, 'modalOrphanGuard.inspect', { showSnackbar: false });
    });
  }, ORPHAN_SETTLE_MS);
}
