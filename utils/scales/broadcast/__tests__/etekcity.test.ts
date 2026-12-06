import { decodeEtekcity } from '@/utils/scales/broadcast/etekcity';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';

function etekcityBody(stable: boolean): number[] {
  const body = new Array<number>(20).fill(0);

  body[0] = 0x01;
  body[10] = 0x9e;
  body[11] = 0x1a;
  body[12] = 0x01;
  body[15] = stable ? 0x01 : 0;

  return body;
}

const COMPANY = [0xd0, 0x06];

describe('decodeEtekcity', () => {
  it('reads a stable weight in grams from a 20-byte FFD0 frame', () => {
    expect(
      decodeEtekcity(
        broadcastInput({
          manufacturer: [...COMPANY, ...etekcityBody(true)],
          serviceUuids: ['FFD0'],
        })
      )
    ).toEqual({
      family: 'etekcity',
      weightKg: 72.35,
      stable: true,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads a settling weight as not stable', () => {
    const reading = decodeEtekcity(
      broadcastInput({ manufacturer: [...COMPANY, ...etekcityBody(false)], serviceUuids: ['FFD0'] })
    );

    expect(reading?.weightKg).toBe(72.35);
    expect(reading?.stable).toBe(false);
  });

  it('returns null for another company identifier', () => {
    expect(
      decodeEtekcity(
        broadcastInput({
          manufacturer: [0xd1, 0x06, ...etekcityBody(true)],
          serviceUuids: ['FFD0'],
        })
      )
    ).toBeNull();
  });

  it('returns null without the FFD0 service', () => {
    expect(
      decodeEtekcity(broadcastInput({ manufacturer: [...COMPANY, ...etekcityBody(true)] }))
    ).toBeNull();
  });

  it('returns null for a body that is not 20 bytes', () => {
    expect(
      decodeEtekcity(
        broadcastInput({
          manufacturer: [...COMPANY, ...etekcityBody(true), 0],
          serviceUuids: ['FFD0'],
        })
      )
    ).toBeNull();
    expect(
      decodeEtekcity(
        broadcastInput({
          manufacturer: [...COMPANY, ...etekcityBody(true).slice(1)],
          serviceUuids: ['FFD0'],
        })
      )
    ).toBeNull();
  });

  it('returns null without manufacturer data', () => {
    expect(decodeEtekcity(broadcastInput({ serviceUuids: ['FFD0'] }))).toBeNull();
  });
});
