export interface QnBroadcastFrame {
  address: string;
  weightKg: number;
  stable: boolean;
  status: number;
}

const HEADER_0 = 0xaa;
const HEADER_1 = 0xbb;
const MIN_LENGTH = 19;
const STATUS_INDEX = 15;
const WEIGHT_INDEX = 17;
const STABLE_LOCKED = 0x01;
const STABLE_FIRMWARE_BIT = 0x20;

const hexByte = (value: number): string => value.toString(16).padStart(2, '0').toUpperCase();

export function decodeQnBroadcast(data: Uint8Array): QnBroadcastFrame | null {
  if (data.length < MIN_LENGTH) {
    return null;
  }

  if (data[0] !== HEADER_0 || data[1] !== HEADER_1) {
    return null;
  }

  const address = Array.from(data.subarray(2, 8), hexByte).join(':');
  const status = data[STATUS_INDEX];
  const rawWeight = data[WEIGHT_INDEX] | (data[WEIGHT_INDEX + 1] << 8);
  const weightKg = Math.round((rawWeight / 100) * 100) / 100;
  const stable = (status & STABLE_LOCKED) !== 0 || (status & STABLE_FIRMWARE_BIT) !== 0;

  return { address, weightKg, stable, status };
}
