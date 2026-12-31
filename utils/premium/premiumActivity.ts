import { createListeners } from '@/utils/createListeners';

import type { PremiumActionFailure } from './premiumState';

export type PremiumActivityKind =
  'subscribe' | 'restore' | 'reset' | 'toggle' | 'supporter' | 'supporterRestore';

export type PremiumProgress = 'store' | 'confirming';

export type PremiumActivityStage = PremiumProgress | 'slow';

export type PremiumBusyLine = PremiumActivityStage | 'reset' | 'toggle';

export type PremiumActivity = { kind: PremiumActivityKind; stage: PremiumActivityStage | null };

export type PremiumActivityOutcome =
  { ok: true; asksConsent?: boolean } | { ok: false; failure: PremiumActionFailure | null };

export const SLOW_CONFIRM_MS = 6000;

type Snapshot = {
  activity: PremiumActivity | null;
  consentPending: boolean;
  failure: PremiumActionFailure | null;
};

const IDLE: Snapshot = { activity: null, consentPending: false, failure: null };

let snapshot: Snapshot = IDLE;
let slowTimer: ReturnType<typeof setTimeout> | undefined;
const { subscribe, notify } = createListeners();

function publish(next: Snapshot): void {
  snapshot = next;
  notify();
}

function clearSlowTimer(): void {
  clearTimeout(slowTimer);
  slowTimer = undefined;
}

export const subscribePremiumActivity = subscribe;

export function getPremiumActivity(): PremiumActivity | null {
  return snapshot.activity;
}

export function getPremiumConsentPending(): boolean {
  return snapshot.consentPending;
}

export function busyLineFor(activity: PremiumActivity | null): PremiumBusyLine | null {
  if (!activity) {
    return null;
  }

  if (activity.kind === 'reset' || activity.kind === 'toggle') {
    return activity.kind;
  }

  return activity.stage ?? 'store';
}

export function beginPremiumActivity(kind: PremiumActivityKind): boolean {
  if (snapshot.activity) {
    return false;
  }

  const isPurchase = kind === 'subscribe' || kind === 'restore';

  publish({
    ...snapshot,
    activity: { kind, stage: isPurchase ? 'store' : null },
    failure: null,
  });

  return true;
}

export function reportPremiumProgress(progress: PremiumProgress): void {
  const current = snapshot.activity;

  if (!current || (current.kind !== 'subscribe' && current.kind !== 'restore')) {
    return;
  }

  if (progress === 'store') {
    clearSlowTimer();
    publish({ ...snapshot, activity: { ...current, stage: 'store' } });

    return;
  }

  if (current.stage === 'confirming' || current.stage === 'slow') {
    return;
  }

  publish({ ...snapshot, activity: { ...current, stage: 'confirming' } });
  clearSlowTimer();
  slowTimer = setTimeout(() => {
    const now = snapshot.activity;

    if (now && now.stage === 'confirming') {
      publish({ ...snapshot, activity: { ...now, stage: 'slow' } });
    }
  }, SLOW_CONFIRM_MS);
}

export function endPremiumActivity(
  kind: PremiumActivityKind,
  outcome: PremiumActivityOutcome
): void {
  clearSlowTimer();

  if (snapshot.activity?.kind !== kind) {
    return;
  }

  const isPurchase = kind === 'subscribe' || kind === 'restore';

  publish({
    activity: null,
    consentPending:
      snapshot.consentPending || (isPurchase && outcome.ok && outcome.asksConsent !== false),
    failure: outcome.ok ? null : outcome.failure,
  });
}

export function takePremiumConsentPending(): boolean {
  const was = snapshot.consentPending;

  if (was) {
    publish({ ...snapshot, consentPending: false });
  }

  return was;
}

export function getPremiumActionFailure(): PremiumActionFailure | null {
  return snapshot.failure;
}

export function dismissPremiumActionFailure(): void {
  if (snapshot.failure !== null) {
    publish({ ...snapshot, failure: null });
  }
}

export function resetPremiumActivity(): void {
  clearSlowTimer();
  publish(IDLE);
}
