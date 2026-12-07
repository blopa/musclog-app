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
const STABLE_FIRMWARE_BIT = 0x20;
const STABLE_LOCKED_STATUS_ES26 = 0x03;
const STABLE_BIT_FT26R = 0x01;
const FT26R_SIGNATURE_INDEX = 19;
const FT26R_SIGNATURE = [0x51, 0x0e, 0x03];

const hexByte = (value: number): string => value.toString(16).padStart(2, '0').toUpperCase();

const hasFt26rSignature = (data: Uint8Array): boolean =>
  data.length >= FT26R_SIGNATURE_INDEX + FT26R_SIGNATURE.length &&
  FT26R_SIGNATURE.every((byte, offset) => data[FT26R_SIGNATURE_INDEX + offset] === byte);

const isLocked = (data: Uint8Array, status: number): boolean =>
  (status & STABLE_FIRMWARE_BIT) !== 0 ||
  status === STABLE_LOCKED_STATUS_ES26 ||
  ((status & STABLE_BIT_FT26R) !== 0 && hasFt26rSignature(data));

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
  const stable = isLocked(data, status);

  return { address, weightKg, stable, status };
}
