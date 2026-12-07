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

function orphanOutcome(healed: boolean, round: number): 'healed' | 'healed-stacked' | 'not-healed' {
  if (!healed) {
    return 'not-healed';
  }

  return round === 0 ? 'healed' : 'healed-stacked';
}

async function healOrphan(mine: number, round: number): Promise<boolean> {
  const native = modalOrphanModule;
  if (!native || !isCurrent(mine)) {
    return false;
  }

  const first = await native.findOrphan();
  if (!first) {
    return false;
  }

  await sleep(ORPHAN_CONFIRM_MS);
  if (!isCurrent(mine)) {
    return false;
  }

  const second = await native.findOrphan();
  if (!second || second.id !== first.id || !isCurrent(mine)) {
    return false;
  }

  const dismissal = await native.dismissOrphan(second.id);
  if (dismissal === 'gone') {
    return false;
  }

  const healed = dismissal === 'dismissed';
  reportModalEvent('ios-modal-orphaned', orphanOutcome(healed, round), {
    route: getCurrentRoute(),
    contentViews: String(second.contentViews),
    depth: String(second.depth),
    round: String(round),
  });

  return healed;
}

async function inspect(mine: number): Promise<void> {
  for (let round = 0; round < ORPHAN_MAX_ROUNDS; round += 1) {
    if (!(await healOrphan(mine, round))) {
      return;
    }

    await sleep(ORPHAN_CONFIRM_MS);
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
    inspect(mine).catch((error) => {
      void handleError(error, 'modalOrphanGuard.inspect', { showSnackbar: false });
    });
  }, ORPHAN_SETTLE_MS);
}
