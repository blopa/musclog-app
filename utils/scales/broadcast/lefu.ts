// Derived from fud-ai (MIT); layout sources and licenses in ./NOTICES.txt
import type { BroadcastDecoder } from '@/utils/scales/broadcast/types';

const LEFU_NAMES = ['WEIGHT SCALE', 'IFIT'];

export const decodeLefu: BroadcastDecoder = ({ body, companyId, localName }) => {
  if ((companyId !== 0xff64 && companyId !== 0x0000) || body.length <= 16) {
    return null;
  }

  if (!LEFU_NAMES.includes(localName.trim().toUpperCase())) {
    return null;
  }

  let checksum = 0;
  for (let i = 6; i < 16; i += 1) {
    checksum ^= body[i];
  }

  if (checksum !== body[16]) {
    return null;
  }

  return {
    family: 'lefu',
    weightKg: (body[9] | (body[10] << 8)) / 100,
    stable: null,
    selfIdentifying: true,
    impedanceOhm: null,
  };
};
