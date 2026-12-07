// Derived from fud-ai (MIT); layout sources and licenses in ./NOTICES.txt
import type { BroadcastDecoder } from '@/utils/scales/broadcast/types';

const YUNMAI_SIGNATURES = [0x0b7417, 0x065211];

export const decodeYunmai: BroadcastDecoder = (input) => {
  const mfg = input.manufacturer;

  if (mfg.length !== 16) {
    return null;
  }

  const signature = (mfg[6] << 16) | (mfg[7] << 8) | mfg[8];

  if (!YUNMAI_SIGNATURES.includes(signature)) {
    return null;
  }

  let check = 0;

  for (let index = 9; index <= 14; index += 1) {
    check ^= mfg[index];
  }

  if (check !== mfg[15]) {
    return null;
  }

  return {
    family: 'yunmai',
    weightKg: ((mfg[11] << 8) | mfg[12]) / 100,
    stable: mfg[10] >= 0x02,
    selfIdentifying: true,
    impedanceOhm: null,
  };
};
