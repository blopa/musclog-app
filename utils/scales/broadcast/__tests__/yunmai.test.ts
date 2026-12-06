import { decodeYunmai } from '@/utils/scales/broadcast/yunmai';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';

const ADDRESS = [0x11, 0x22, 0x33, 0x44, 0x55, 0x66];

function yunmaiFrame(signature: number[], state: number): number[] {
  const frame = [...ADDRESS.slice().reverse(), ...signature, 0x04, state, 0x1c, 0x43, 0, 0, 0];

  frame[15] = frame.slice(9, 15).reduce((value, byte) => value ^ byte, 0);

  return frame;
}

const SIGNATURE = [0x0b, 0x74, 0x17];

describe('decodeYunmai', () => {
  it('reads a settled weight in big-endian hundredths of a kilogram', () => {
    expect(decodeYunmai(broadcastInput({ manufacturer: yunmaiFrame(SIGNATURE, 0x02) }))).toEqual({
      family: 'yunmai',
      weightKg: expect.closeTo(72.35, 2),
      stable: true,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads a measuring weight as not stable', () => {
    const reading = decodeYunmai(broadcastInput({ manufacturer: yunmaiFrame(SIGNATURE, 0x01) }));

    expect(reading?.weightKg).toBeCloseTo(72.35, 2);
    expect(reading?.stable).toBe(false);
  });

  it('accepts the second signature 06 52 11', () => {
    expect(
      decodeYunmai(broadcastInput({ manufacturer: yunmaiFrame([0x06, 0x52, 0x11], 0x02) }))
        ?.weightKg
    ).toBeCloseTo(72.35, 2);
  });

  it('returns null for an unknown signature', () => {
    expect(
      decodeYunmai(broadcastInput({ manufacturer: yunmaiFrame([0x0b, 0x74, 0x18], 0x02) }))
    ).toBeNull();
  });

  it('returns null when the checksum is wrong', () => {
    const frame = yunmaiFrame(SIGNATURE, 0x02);

    frame[15] ^= 0x01;

    expect(decodeYunmai(broadcastInput({ manufacturer: frame }))).toBeNull();
  });

  it('returns null for a frame that is not 16 bytes', () => {
    expect(
      decodeYunmai(broadcastInput({ manufacturer: [...yunmaiFrame(SIGNATURE, 0x02), 0] }))
    ).toBeNull();
    expect(
      decodeYunmai(broadcastInput({ manufacturer: yunmaiFrame(SIGNATURE, 0x02).slice(1) }))
    ).toBeNull();
  });

  it('returns null without manufacturer data', () => {
    expect(decodeYunmai(broadcastInput())).toBeNull();
  });
});
