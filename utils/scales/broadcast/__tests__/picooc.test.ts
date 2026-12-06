import { decodePicooc } from '@/utils/scales/broadcast/picooc';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';

function picoocFrame(stateByte: number): number[] {
  const frame = [
    0x11,
    0x22,
    0x33,
    0x44,
    0x55,
    0x66,
    stateByte,
    0x1f,
    0x05,
    0xa7,
    0xff,
    0xff,
    0x06,
    0x3b,
    0,
    0,
  ];

  frame[15] = (0xff - frame.slice(0, 15).reduce((value, byte) => (value + byte) & 0xff, 0)) & 0xff;

  return frame;
}

describe('decodePicooc', () => {
  it('reads a stable weight in 0.05 kg steps from a PICOOC name', () => {
    expect(
      decodePicooc(broadcastInput({ manufacturer: picoocFrame(0x39), name: 'PICOOC-L' }))
    ).toEqual({
      family: 'picooc',
      weightKg: expect.closeTo(72.35, 2),
      stable: true,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads a measuring weight as not stable', () => {
    const reading = decodePicooc(
      broadcastInput({ manufacturer: picoocFrame(0x31), name: 'picooc-l' })
    );

    expect(reading?.weightKg).toBeCloseTo(72.35, 2);
    expect(reading?.stable).toBe(false);
  });

  it('returns null when the name does not start with PICOOC', () => {
    expect(
      decodePicooc(broadcastInput({ manufacturer: picoocFrame(0x39), name: 'Headphones' }))
    ).toBeNull();
  });

  it('returns null without a name', () => {
    expect(decodePicooc(broadcastInput({ manufacturer: picoocFrame(0x39) }))).toBeNull();
  });

  it('returns null when the bytes do not sum to FF', () => {
    const frame = picoocFrame(0x39);

    frame[15] ^= 0x01;

    expect(decodePicooc(broadcastInput({ manufacturer: frame, name: 'PICOOC-L' }))).toBeNull();
  });

  it('returns null for a frame that is not 16 bytes', () => {
    expect(
      decodePicooc(broadcastInput({ manufacturer: [...picoocFrame(0x39), 0], name: 'PICOOC-L' }))
    ).toBeNull();
  });
});
