// Derived from fud-ai (MIT); layout sources and licenses in ./NOTICES.txt
import type { BroadcastDecoder } from '@/utils/scales/broadcast/types';

const ETEKCITY_COMPANY_ID = 0x06d0;
const ETEKCITY_SERVICE = 'FFD0';
const ETEKCITY_BODY_LENGTH = 20;

export const decodeEtekcity: BroadcastDecoder = (input) => {
  const { body } = input;

  if (
    input.companyId !== ETEKCITY_COMPANY_ID ||
    body.length !== ETEKCITY_BODY_LENGTH ||
    !input.serviceUuids.includes(ETEKCITY_SERVICE)
  ) {
    return null;
  }

  const grams = body[10] | (body[11] << 8) | (body[12] << 16);

  return {
    family: 'etekcity',
    weightKg: grams / 1000,
    stable: body[15] === 0x01,
    selfIdentifying: true,
    impedanceOhm: null,
  };
};
