import type { BroadcastDecoder } from '@/utils/scales/broadcast/types';
import { decodeQnBroadcast } from '@/utils/scales/qnBroadcast';

const QN_COMPANY_ID = 0xffff;

export const decodeQn: BroadcastDecoder = (input) => {
  if (input.companyId !== QN_COMPANY_ID) {
    return null;
  }

  const frame = decodeQnBroadcast(input.body);
  if (!frame) {
    return null;
  }

  return {
    family: 'qnBroadcast',
    weightKg: frame.weightKg,
    stable: frame.stable,
    selfIdentifying: true,
    impedanceOhm: null,
  };
};
