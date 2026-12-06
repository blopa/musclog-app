// Derived from fud-ai (MIT); layout sources and licenses in ./NOTICES.txt
import type { BroadcastDecoder } from '@/utils/scales/broadcast/types';

export const decodeEufy: BroadcastDecoder = ({ body, companyId }) => {
  if (companyId !== 0xbc64 || body.length < 14 || (body[10] & 0x01) === 0) {
    return null;
  }

  return {
    family: 'eufy',
    weightKg: (body[12] | (body[13] << 8)) / 100,
    stable: null,
    selfIdentifying: false,
    impedanceOhm: null,
  };
};
