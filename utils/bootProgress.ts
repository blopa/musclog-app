import { createListeners } from '@/utils/createListeners';

export type BootProgressSnapshot = {
  active: boolean;
  visible: boolean;
  completed: number;
  total: number;
  target: number;
};

type BootProgressState = BootProgressSnapshot & {
  stepWeights: number[];
  stepIndex: number;
};

const REVEAL_DELAY_MS = 200;

const EMPTY_BOOT_SNAPSHOT: BootProgressSnapshot = {
  active: false,
  visible: false,
  completed: 0,
  total: 0,
  target: 0,
};

const EMPTY_BOOT_PROGRESS: BootProgressState = {
  ...EMPTY_BOOT_SNAPSHOT,
  stepWeights: [],
  stepIndex: 0,
};

let state = EMPTY_BOOT_PROGRESS;
let snapshot = EMPTY_BOOT_SNAPSHOT;
let revealTimer: ReturnType<typeof setTimeout> | undefined;
const { subscribe, notify: emit } = createListeners();

function setBootProgress(next: BootProgressState) {
  state = next;
  const { active, visible, completed, total, target } = next;
  snapshot = { active, visible, completed, total, target };
  emit();
}

function cancelReveal() {
  clearTimeout(revealTimer);
  revealTimer = undefined;
}

function ceilingFor(
  completed: number,
  index: number,
  total: number,
  stepWeights: number[]
): number {
  const inFlightWeight = stepWeights[index] ?? 0;
  return Math.min(total, completed + inFlightWeight);
}

export function startBootProgress(weights: number[]): void {
  cancelReveal();
  const stepWeights = weights.filter((weight) => Number.isFinite(weight) && weight > 0);
  const total = stepWeights.reduce((sum, weight) => sum + weight, 0);

  if (total <= 0) {
    setBootProgress(EMPTY_BOOT_PROGRESS);
    return;
  }

  // This timer controls the splash UI only. Database boot never awaits it.
  revealTimer = setTimeout(() => {
    revealTimer = undefined;
    if (state.active) {
      setBootProgress({ ...state, visible: true });
    }
  }, REVEAL_DELAY_MS);

  setBootProgress({
    active: true,
    visible: false,
    completed: 0,
    total,
    target: ceilingFor(0, 0, total, stepWeights),
    stepWeights,
    stepIndex: 0,
  });
}

export function advanceBootProgressStep(): void {
  if (!state.active || state.total <= 0 || state.stepIndex >= state.stepWeights.length) {
    return;
  }

  const completed = Math.min(state.total, state.completed + state.stepWeights[state.stepIndex]);
  const stepIndex = state.stepIndex + 1;

  setBootProgress({
    ...state,
    completed,
    stepIndex,
    target: ceilingFor(completed, stepIndex, state.total, state.stepWeights),
  });
}

export function finishBootProgress(): void {
  cancelReveal();
  if (!state.active) {
    return;
  }

  setBootProgress({
    ...EMPTY_BOOT_PROGRESS,
    completed: state.total,
    total: state.total,
    target: state.total,
  });
}

export function getBootProgressSnapshot(): BootProgressSnapshot {
  return snapshot;
}

export const subscribeBootProgress = subscribe;
