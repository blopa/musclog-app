// Derived from fud-ai (MIT); layout sources and licenses in ./NOTICES.txt
import type { BroadcastDecoder, BroadcastInput } from '@/utils/scales/broadcast/types';

export const ICOMON_PLAUSIBLE_OHMS = { min: 200, max: 1500 } as const;

const WEIGHT_KIND = 0xad;
const IMPEDANCE_KIND = 0xa6;

function icomonPayload(manufacturer: Uint8Array): number[] | null {
  if (manufacturer.length < 14) {
    return null;
  }

  const key = manufacturer[1];
  const payload = Array.from(manufacturer.slice(8, 14), (byte) => byte ^ key);
  const sum = payload[0] + payload[1] + payload[2] + payload[3] + payload[4];
  if ((sum & 0x1f) !== (payload[5] & 0x1f)) {
    return null;
  }

  return payload;
}

function isNamedIcomon(input: BroadcastInput): boolean {
  return (
    input.localName.trim().toUpperCase().startsWith('AAA') || input.serviceUuids.includes('FFB0')
  );
}

export const decodeIcomon: BroadcastDecoder = (input) => {
  const payload = icomonPayload(input.manufacturer);
  if (!payload || payload[4] !== WEIGHT_KIND) {
    return null;
  }

  const value = ((payload[0] << 24) | (payload[1] << 16) | (payload[2] << 8) | payload[3]) >>> 0;
  return {
    family: 'icomon',
    weightKg: (value & 0x3ffff) / 1000,
    stable: value >>> 31 === 1,
    selfIdentifying: isNamedIcomon(input),
    impedanceOhm: null,
  };
};

export function readIcomonBodyMeasurement(input: BroadcastInput): number | null {
  const payload = icomonPayload(input.manufacturer);
  if (!payload || payload[4] !== IMPEDANCE_KIND) {
    return null;
  }

  return (payload[0] << 8) | payload[1];
}

export function decodeIcomonImpedance(input: BroadcastInput): number | null {
  const ohms = readIcomonBodyMeasurement(input);

  return ohms !== null && ohms >= ICOMON_PLAUSIBLE_OHMS.min && ohms <= ICOMON_PLAUSIBLE_OHMS.max
    ? ohms
    : null;
}

export function recogniseIcomon(input: BroadcastInput): boolean {
  const payload = icomonPayload(input.manufacturer);

  return (
    payload !== null &&
    (payload[4] === WEIGHT_KIND || payload[4] === IMPEDANCE_KIND) &&
    isNamedIcomon(input)
  );
}
