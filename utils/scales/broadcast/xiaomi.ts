// Derived from fud-ai (MIT); layout sources and licenses in ./NOTICES.txt
import type { BroadcastDecoder, BroadcastReading } from '@/utils/scales/broadcast/types';

const POUNDS_PER_KILOGRAM = 2.204_622_621_8;

function le16(bytes: Uint8Array, at: number): number {
  return bytes[at] | (bytes[at + 1] << 8);
}

function xiaomiReading(raw: number, unitByte: number, stable: boolean): BroadcastReading {
  let weightKg: number;

  if (unitByte & 0x01) {
    weightKg = raw / 100 / POUNDS_PER_KILOGRAM;
  } else if (unitByte & 0x10) {
    weightKg = raw / 100 / 2;
  } else {
    weightKg = raw / 200;
  }

  return { family: 'xiaomi', weightKg, stable, selfIdentifying: true, impedanceOhm: null };
}

export const decodeXiaomi: BroadcastDecoder = (input) => {
  const mi = input.serviceData.get('181D');

  if (mi?.length === 10) {
    const control = mi[0];

    return xiaomiReading(control & 0x80 ? 0 : le16(mi, 1), control, (control & 0x20) !== 0);
  }

  const composition = input.serviceData.get('181B');

  if (composition?.length === 13) {
    return xiaomiReading(
      composition[1] & 0x80 ? 0 : le16(composition, 11),
      composition[0],
      (composition[1] & 0x20) !== 0
    );
  }

  return null;
};
