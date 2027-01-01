import AsyncStorage from '@react-native-async-storage/async-storage';

import { PREMIUM_DEVICE_STATE } from '@/constants/misc';
import { isRecord } from '@/utils/isRecord';
import { RC_ID_PATTERN } from '@/utils/premium/deviceKeyCrypto';
import {
  parseDevices,
  parseIsoDate,
  parsePercent,
  parsePlan,
  PREMIUM_PERIOD_STATUSES,
  type PremiumDevices,
  type PremiumPeriodStatus,
  type PremiumPlan,
} from '@/utils/premium/premiumState';
import { createSerialQueue } from '@/utils/serialQueue';

export type PremiumLocalState = {
  rcId: string | null;
  removed: boolean;
  lastStatus: PremiumPeriodStatus | null;
  usedPct: number | null;
  resetsAt: string | null;
  devices: PremiumDevices | null;
  plan: PremiumPlan;
};

export const EMPTY_PREMIUM_LOCAL_STATE: PremiumLocalState = {
  rcId: null,
  removed: false,
  lastStatus: null,
  usedPct: null,
  resetsAt: null,
  devices: null,
  plan: 'iron',
};

export function parsePremiumLocalState(raw: string | null): PremiumLocalState {
  if (typeof raw !== 'string') {
    return { ...EMPTY_PREMIUM_LOCAL_STATE };
  }

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ...EMPTY_PREMIUM_LOCAL_STATE };
  }

  if (!isRecord(data)) {
    return { ...EMPTY_PREMIUM_LOCAL_STATE };
  }

  const rcId = typeof data.rcId === 'string' && RC_ID_PATTERN.test(data.rcId) ? data.rcId : null;
  const lastStatus = PREMIUM_PERIOD_STATUSES.find((kind) => kind === data.lastStatus) ?? null;
  const usedPct = parsePercent(data.usedPct);

  return {
    rcId,
    removed: data.removed === true,
    lastStatus,
    usedPct,
    resetsAt: parseIsoDate(data.resetsAt),
    devices: parseDevices(data.devices),
    plan: parsePlan(data.plan),
  };
}

export async function loadPremiumLocalState(): Promise<PremiumLocalState> {
  try {
    return parsePremiumLocalState(await AsyncStorage.getItem(PREMIUM_DEVICE_STATE));
  } catch {
    return { ...EMPTY_PREMIUM_LOCAL_STATE };
  }
}

const queue = createSerialQueue();

export function savePremiumLocalState(
  patch: Partial<PremiumLocalState>
): Promise<PremiumLocalState> {
  return queue.run(async () => {
    const current = await loadPremiumLocalState();
    const next = parsePremiumLocalState(JSON.stringify({ ...current, ...patch }));
    try {
      await AsyncStorage.setItem(PREMIUM_DEVICE_STATE, JSON.stringify(next));
    } catch {}

    return next;
  });
}

export function clearPremiumLocalState(): Promise<void> {
  return queue.run(async () => {
    try {
      await AsyncStorage.removeItem(PREMIUM_DEVICE_STATE);
    } catch {}
  });
}
