// Derived from fud-ai (MIT); layout sources and licenses in ./NOTICES.txt
import type { BroadcastDecoder, BroadcastReading } from '@/utils/scales/broadcast/types';

const POUNDS_PER_KILOGRAM = 2.204_622_621_8;
const KILOGRAMS_PER_STONE = 6.350_293_18;

function okokWeight(msb: number, lsb: number, attributes: number): number {
  const resolution = (attributes >> 1) & 0x3;
  let divider = 10;

  if (resolution === 1) {
    divider = 1;
  } else if (resolution === 2) {
    divider = 100;
  }

  const raw = (msb << 8) | lsb;

  switch ((attributes >> 3) & 0x3) {
    case 0:
      return raw / divider;
    case 1:
      return raw / divider / 2;
    case 2:
      return raw / divider / POUNDS_PER_KILOGRAM;
    default:
      return msb * KILOGRAMS_PER_STONE + lsb / divider / POUNDS_PER_KILOGRAM;
  }
}

function xorFrom(bytes: Uint8Array, from: number, to: number, seed: number): number {
  let value = seed;

  for (let index = from; index < to; index += 1) {
    value ^= bytes[index];
  }

  return value;
}

function okokReading(
  weightKg: number,
  stable: boolean | null,
  selfIdentifying: boolean
): BroadcastReading {
  return { family: 'okok', weightKg, stable, selfIdentifying, impedanceOhm: null };
}

export const decodeOkok: BroadcastDecoder = (input) => {
  const { body } = input;

  switch (input.companyId) {
    case 0x20ca: {
      if (body.length !== 19 || xorFrom(body, 0, 12, 0x20) !== body[12]) {
        return null;
      }

      const divider = body[6] & 0x04 ? 100 : 10;

      return okokReading(((body[8] << 8) | body[9]) / divider, (body[6] & 0x01) !== 0, true);
    }

    case 0x11ca: {
      if (body.length !== 23 || xorFrom(body, 0, 16, 0xca ^ 0x11) !== body[16]) {
        return null;
      }

      return okokReading(okokWeight(body[3], body[4], body[9]), null, true);
    }

    case 0xf0ff: {
      if (body.length < 4) {
        return null;
      }

      return okokReading(((body[3] << 8) | body[2]) / 10, null, false);
    }

    default: {
      if ((input.companyId & 0xff) !== 0xc0 || body.length < 13) {
        return null;
      }

      return okokReading(okokWeight(body[0], body[1], body[6]), (body[6] & 0x01) !== 0, false);
    }
  }
};
