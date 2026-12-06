// Derived from fud-ai (MIT); layout sources and licenses in ./NOTICES.txt
import type { BroadcastDecoder } from '@/utils/scales/broadcast/types';

export const decodeScaleUp: BroadcastDecoder = ({ manufacturer, localName }) => {
  if (localName.trim().toLowerCase() !== 'da' || manufacturer.length !== 11) {
    return null;
  }

  const flag = manufacturer[0];
  if (flag !== 0xd0 && flag !== 0xe0) {
    return null;
  }

  return {
    family: 'scaleUp',
    weightKg: ((manufacturer[1] << 8) | manufacturer[2]) / 100,
    stable: flag === 0xe0,
    selfIdentifying: true,
    impedanceOhm: null,
  };
};
