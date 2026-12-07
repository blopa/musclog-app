import { decodeScaleUp } from '@/utils/scales/broadcast/scaleUp';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';

const address = [0x11, 0x22, 0x33, 0x44, 0x55, 0x66];

describe('decodeScaleUp', () => {
  it('reads a locked Scale Up frame (flag E0)', () => {
    expect(
      decodeScaleUp(
        broadcastInput({ manufacturer: [0xe0, 0x1c, 0x43, 0x01, 0xf4, ...address], name: 'da' })
      )
    ).toEqual({
      family: 'scaleUp',
      weightKg: 72.35,
      stable: true,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads a measuring Scale Up frame (flag D0)', () => {
    expect(
      decodeScaleUp(
        broadcastInput({ manufacturer: [0xd0, 0x1c, 0x43, 0x00, 0x00, ...address], name: 'da' })
      )
    ).toMatchObject({ family: 'scaleUp', weightKg: 72.35, stable: false });
  });

  it('accepts the name in any letter case', () => {
    expect(
      decodeScaleUp(
        broadcastInput({ manufacturer: [0xe0, 0x1c, 0x43, 0x01, 0xf4, ...address], name: 'DA' })
      )
    ).toMatchObject({ weightKg: 72.35 });
  });

  it('rejects a frame from another device that starts the same way', () => {
    expect(
      decodeScaleUp(
        broadcastInput({
          manufacturer: [0xe0, 0x1c, 0x43, 0x01, 0xf4, ...address],
          name: 'Pixel Buds',
        })
      )
    ).toBeNull();
  });

  it('rejects a flag byte that is neither D0 nor E0', () => {
    expect(
      decodeScaleUp(
        broadcastInput({ manufacturer: [0x00, 0x1c, 0x43, 0x01, 0xf4, ...address], name: 'da' })
      )
    ).toBeNull();
  });

  it('rejects a frame of the wrong length', () => {
    expect(
      decodeScaleUp(broadcastInput({ manufacturer: [0xe0, 0x1c, 0x43, 0x01, 0xf4], name: 'da' }))
    ).toBeNull();
    expect(
      decodeScaleUp(
        broadcastInput({
          manufacturer: [0xe0, 0x1c, 0x43, 0x01, 0xf4, ...address, 0x00],
          name: 'da',
        })
      )
    ).toBeNull();
  });
});
