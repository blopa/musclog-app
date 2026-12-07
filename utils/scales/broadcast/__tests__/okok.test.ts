import { decodeOkok } from '@/utils/scales/broadcast/okok';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';

function xorOf(bytes: number[], seed: number): number {
  return bytes.reduce((value, byte) => value ^ byte, seed);
}

function v20Body(flags: number, weightHigh: number, weightLow: number): number[] {
  const body = new Array<number>(19).fill(0);

  body[6] = flags;
  body[8] = weightHigh;
  body[9] = weightLow;
  body[12] = xorOf(body.slice(0, 12), 0x20);

  return body;
}

function v11Body(attributes: number, msb: number, lsb: number): number[] {
  const body = new Array<number>(23).fill(0);

  body[3] = msb;
  body[4] = lsb;
  body[9] = attributes;
  body[16] = xorOf(body.slice(0, 16), 0xca ^ 0x11);

  return body;
}

function olderBody(flags: number, msb: number, lsb: number, length = 13): number[] {
  const body = new Array<number>(length).fill(0);

  body[0] = msb;
  body[1] = lsb;
  body[6] = flags;

  return body;
}

describe('decodeOkok', () => {
  it('reads a 0x20CA weight at 0.01 kg resolution and stable', () => {
    expect(
      decodeOkok(broadcastInput({ manufacturer: [0xca, 0x20, ...v20Body(0x05, 0x1c, 0x43)] }))
    ).toEqual({
      family: 'okok',
      weightKg: expect.closeTo(72.35, 2),
      stable: true,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads a 0x20CA weight at 0.1 kg resolution', () => {
    const reading = decodeOkok(
      broadcastInput({ manufacturer: [0xca, 0x20, ...v20Body(0x01, 0x02, 0xd3)] })
    );

    expect(reading?.weightKg).toBeCloseTo(72.3, 2);
    expect(reading?.stable).toBe(true);
  });

  it('returns null for a 0x20CA frame whose checksum is wrong', () => {
    const body = v20Body(0x05, 0x1c, 0x43);

    body[12] ^= 0xff;

    expect(decodeOkok(broadcastInput({ manufacturer: [0xca, 0x20, ...body] }))).toBeNull();
  });

  it('returns null for a 0x20CA frame that is not 19 bytes', () => {
    expect(
      decodeOkok(broadcastInput({ manufacturer: [0xca, 0x20, ...v20Body(0x05, 0x1c, 0x43), 0] }))
    ).toBeNull();
  });

  it('reads a 0x11CA weight in kilograms', () => {
    const reading = decodeOkok(
      broadcastInput({ manufacturer: [0xca, 0x11, ...v11Body(0x04, 0x1c, 0x43)] })
    );

    expect(reading).toEqual({
      family: 'okok',
      weightKg: expect.closeTo(72.35, 2),
      stable: null,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads a 0x11CA weight in pounds', () => {
    const reading = decodeOkok(
      broadcastInput({ manufacturer: [0xca, 0x11, ...v11Body(0x10, 0x06, 0x3b)] })
    );

    expect(reading?.weightKg).toBeCloseTo(72.348, 3);
  });

  it('returns null for a 0x11CA frame whose checksum is wrong', () => {
    const body = v11Body(0x04, 0x1c, 0x43);

    body[16] ^= 0x01;

    expect(decodeOkok(broadcastInput({ manufacturer: [0xca, 0x11, ...body] }))).toBeNull();
  });

  it('returns null for a 0x11CA frame that is not 23 bytes', () => {
    expect(
      decodeOkok(broadcastInput({ manufacturer: [0xca, 0x11, ...v11Body(0x04, 0x1c, 0x43), 0] }))
    ).toBeNull();
  });

  it('reads an 0xF0FF weight at 0.1 kg and leaves stable unknown', () => {
    expect(
      decodeOkok(broadcastInput({ manufacturer: [0xff, 0xf0, 0x00, 0x00, 0xd3, 0x02] }))
    ).toEqual({
      family: 'okok',
      weightKg: expect.closeTo(72.3, 2),
      stable: null,
      selfIdentifying: false,
      impedanceOhm: null,
    });
  });

  it('returns null for an 0xF0FF frame shorter than 4 bytes', () => {
    expect(decodeOkok(broadcastInput({ manufacturer: [0xff, 0xf0, 0x00, 0x00, 0xd3] }))).toBeNull();
  });

  it('reads a C0 low-byte weight with its stable flag and is not self-identifying', () => {
    const stable = decodeOkok(
      broadcastInput({ manufacturer: [0xc0, 0x10, ...olderBody(0x01, 0x02, 0xd3)] })
    );
    const settling = decodeOkok(
      broadcastInput({ manufacturer: [0xc0, 0x10, ...olderBody(0x00, 0x02, 0xd3)] })
    );

    expect(stable).toEqual({
      family: 'okok',
      weightKg: expect.closeTo(72.3, 2),
      stable: true,
      selfIdentifying: false,
      impedanceOhm: null,
    });
    expect(settling?.stable).toBe(false);
  });

  it('reads a C0 weight in stones and pounds', () => {
    const body = olderBody(0x19, 11, 55);
    const reading = decodeOkok(broadcastInput({ manufacturer: [0xc0, 0x10, ...body] }));

    expect(reading?.weightKg).toBeCloseTo(11 * 6.350_293_18 + 5.5 / 2.204_622_621_8, 6);
    expect(reading?.stable).toBe(true);
  });

  it('returns null for a C0 frame shorter than 13 bytes', () => {
    expect(
      decodeOkok(broadcastInput({ manufacturer: [0xc0, 0x10, ...olderBody(0x01, 0x02, 0xd3, 12)] }))
    ).toBeNull();
  });

  it('returns null for a company identifier whose low byte is not C0', () => {
    expect(
      decodeOkok(broadcastInput({ manufacturer: [0xc1, 0x10, ...olderBody(0x01, 0x02, 0xd3)] }))
    ).toBeNull();
  });

  it('returns null without manufacturer data', () => {
    expect(decodeOkok(broadcastInput())).toBeNull();
  });
});
