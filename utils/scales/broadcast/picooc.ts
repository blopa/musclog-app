// Derived from fud-ai (MIT); layout sources and licenses in ./NOTICES.txt
import type { BroadcastDecoder } from '@/utils/scales/broadcast/types';

export const decodePicooc: BroadcastDecoder = (input) => {
  const mfg = input.manufacturer;

  if (mfg.length !== 16 || !input.localName.toUpperCase().startsWith('PICOOC')) {
    return null;
  }

  let sum = 0;

  for (const byte of mfg) {
    sum = (sum + byte) & 0xff;
  }

  if (sum !== 0xff) {
    return null;
  }

  return {
    family: 'picooc',
    weightKg: ((mfg[8] << 8) | mfg[9]) / 20,
    stable: mfg[6] === 0x39,
    selfIdentifying: true,
    impedanceOhm: null,
  };
};
