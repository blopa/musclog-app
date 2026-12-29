import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useEffect, useEffectEvent } from 'react';

import { radioArbiter } from '@/services/devices/radioArbiter';
import { getSensorTransport } from '@/services/devices/transport';
import type { DeviceErrorCode } from '@/utils/devices/deviceErrors';
import type { DiscoveredDevice } from '@/utils/devices/discovery';

export const SCAN_MS = 15_000;
export const SCAN_TIPS_MS = 8_000;

const NO_DEVICES: DiscoveredDevice[] = [];

export function canStartScan(now = Date.now()): boolean {
  return radioArbiter.scanStartWaitMs(now) === 0;
}

type DiscoveryInput = {
  active: boolean;
  round: number;
  onEnded: () => void;
  onError: (code: DeviceErrorCode) => void;
};

export function useDeviceDiscovery({ active, round, onEnded, onError }: DiscoveryInput) {
  const [devices, setDevices] = useKeyedState<DiscoveredDevice[]>(() => NO_DEVICES, [round]);
  const [showTips, setShowTips] = useKeyedState<boolean>(() => false, [round]);
  const ended = useEffectEvent(onEnded);
  const failed = useEffectEvent(onError);

  useEffect(() => {
    if (!active) {
      return;
    }

    const lease = radioArbiter.claimScan('sensorDiscovery');
    const stop = getSensorTransport().startDiscovery({
      timeoutMs: SCAN_MS,
      onUpdate: setDevices,
      onError: (code) => failed(code),
    });
    const tips = setTimeout(() => setShowTips(true), SCAN_TIPS_MS);
    const end = setTimeout(() => {
      lease.release();
      stop();
      ended();
    }, SCAN_MS);

    return () => {
      clearTimeout(tips);
      clearTimeout(end);
      lease.release();
      stop();
    };
  }, [active, round, setDevices, setShowTips]);

  return { devices, showTips };
}
