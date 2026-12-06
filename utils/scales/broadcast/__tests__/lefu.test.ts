import { decodeLefu } from '@/utils/scales/broadcast/lefu';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';

function lefuBody(options: { length?: number; tamper?: boolean } = {}): number[] {
  const body = new Array<number>(options.length ?? 17).fill(0);
  body[6] = 0xce;
  body[7] = 0x01;
  body[8] = 0x02;
  body[9] = 0x43;
  body[10] = 0x1c;
  if (body.length > 16) {
    body[16] = body.slice(6, 16).reduce((acc, byte) => acc ^ byte, 0) ^ (options.tamper ? 0xff : 0);
  }
  return body;
}

describe('decodeLefu', () => {
  it('reads a Sinocare Weight Scale frame', () => {
    expect(
      decodeLefu(
        broadcastInput({ manufacturer: [0x64, 0xff, ...lefuBody()], name: 'Weight Scale' })
      )
    ).toEqual({
      family: 'lefu',
      weightKg: 72.35,
      stable: null,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads an IFIT frame sent with company identifier 0000', () => {
    expect(
      decodeLefu(broadcastInput({ manufacturer: [0x00, 0x00, ...lefuBody()], name: 'IFIT' }))
    ).toMatchObject({
      family: 'lefu',
      weightKg: 72.35,
    });
  });

  it('rejects another brand that shares the company identifier', () => {
    expect(
      decodeLefu(broadcastInput({ manufacturer: [0x64, 0xff, ...lefuBody()], name: 'eufy T9149' }))
    ).toBeNull();
  });

  it('rejects a company identifier it does not speak', () => {
    expect(
      decodeLefu(
        broadcastInput({ manufacturer: [0x34, 0x12, ...lefuBody()], name: 'Weight Scale' })
      )
    ).toBeNull();
  });

  it('rejects a frame whose checksum does not match', () => {
    expect(
      decodeLefu(
        broadcastInput({
          manufacturer: [0x64, 0xff, ...lefuBody({ tamper: true })],
          name: 'Weight Scale',
        })
      )
    ).toBeNull();
  });

  it('rejects a body too short to carry a checksum and weight', () => {
    expect(
      decodeLefu(
        broadcastInput({
          manufacturer: [0x64, 0xff, ...lefuBody({ length: 16 })],
          name: 'Weight Scale',
        })
      )
    ).toBeNull();
  });

  it('rejects an empty advertisement', () => {
    expect(decodeLefu(broadcastInput({}))).toBeNull();
  });
});
