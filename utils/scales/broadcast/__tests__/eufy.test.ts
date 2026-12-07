import { decodeEufy } from '@/utils/scales/broadcast/eufy';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';

function eufyBody(flags: number, length = 19): number[] {
  const body = new Array<number>(length).fill(0);
  body[10] = flags;
  if (length > 13) {
    body[12] = 0x43;
    body[13] = 0x1c;
  }
  return body;
}

describe('decodeEufy', () => {
  it('reads an Eufy C20 frame whose flag bit 0 is set', () => {
    expect(decodeEufy(broadcastInput({ manufacturer: [0x64, 0xbc, ...eufyBody(0x01)] }))).toEqual({
      family: 'eufy',
      weightKg: 72.35,
      stable: null,
      selfIdentifying: false,
      impedanceOhm: null,
    });
  });

  it('rejects a frame without a weight flag', () => {
    expect(
      decodeEufy(broadcastInput({ manufacturer: [0x64, 0xbc, ...eufyBody(0x40)] }))
    ).toBeNull();
  });

  it('rejects another company identifier', () => {
    expect(
      decodeEufy(broadcastInput({ manufacturer: [0x4c, 0x00, ...eufyBody(0x01)] }))
    ).toBeNull();
  });

  it('rejects a body shorter than the weight field', () => {
    expect(
      decodeEufy(broadcastInput({ manufacturer: [0x64, 0xbc, ...eufyBody(0x01, 11)] }))
    ).toBeNull();
  });

  it('rejects an empty advertisement', () => {
    expect(decodeEufy(broadcastInput({}))).toBeNull();
  });
});
