import {
  decodeIcomon,
  decodeIcomonImpedance,
  readIcomonBodyMeasurement,
  recogniseIcomon,
  ICOMON_PLAUSIBLE_OHMS,
} from '@/utils/scales/broadcast/icomon';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';

const address = [0x11, 0x22, 0x33, 0x44, 0x55, 0x66];

function sum5(bytes: number[]): number {
  return bytes.slice(0, 5).reduce((acc, byte) => acc + byte, 0);
}

function icomonManufacturer(
  options: {
    grams?: number;
    locked?: boolean;
    type?: number;
    key?: number;
    breakChecksum?: boolean;
  } = {}
): number[] {
  const key = options.key ?? 0xa0;
  const value = (options.locked ? 0x80000000 : 0) + (options.grams ?? 0);
  const payload = [
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
    options.type ?? 0xad,
  ];
  payload.push((sum5(payload) & 0x1f) + (options.breakChecksum ? 1 : 0));
  return [0xac, key, ...[...address].reverse(), ...payload.map((byte) => byte ^ key)];
}

function impedanceManufacturer(ohms: number, key = 0xa0): number[] {
  const payload = [(ohms >> 8) & 0xff, ohms & 0xff, 0x00, 0x00, 0xa6];
  payload.push(sum5(payload) & 0x1f);
  return [0xac, key, ...[...address].reverse(), ...payload.map((byte) => byte ^ key)];
}

const REAL_IDLE_FRAME = [
  0xac, 0xa0, 0x33, 0x25, 0x2b, 0x5d, 0x85, 0xa0, 0xa0, 0x2c, 0xa0, 0xa0, 0x0d, 0xb9,
];
const REAL_WEIGHING_FRAME = [
  0xac, 0xa0, 0x33, 0x25, 0x2b, 0x5d, 0x85, 0xa0, 0x20, 0x2d, 0xae, 0x2c, 0x0d, 0xb4,
];
const REAL_BODY_FRAME = [
  0xac, 0xa0, 0x33, 0x25, 0x2b, 0x5d, 0x85, 0xa0, 0xa2, 0xb0, 0xa0, 0xa2, 0x06, 0xba,
];
const REAL_NO_RESISTANCE_FRAME = [
  0xac, 0xa0, 0x33, 0x25, 0x2b, 0x5d, 0x85, 0xa0, 0xa0, 0xa0, 0xa0, 0xa0, 0x06, 0xa6,
];

describe('decodeIcomon', () => {
  it('reads a locked weight frame', () => {
    expect(
      decodeIcomon(
        broadcastInput({
          manufacturer: icomonManufacturer({ grams: 72350, locked: true }),
          name: 'AAA002',
        })
      )
    ).toEqual({
      family: 'icomon',
      weightKg: 72.35,
      stable: true,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads a settling weight frame, which is not stable yet', () => {
    expect(
      decodeIcomon(broadcastInput({ manufacturer: icomonManufacturer({ grams: 71900 }) }))
    ).toMatchObject({
      family: 'icomon',
      weightKg: 71.9,
      stable: false,
      selfIdentifying: false,
    });
  });

  it('reads a weight frame with another key byte', () => {
    expect(
      decodeIcomon(
        broadcastInput({
          manufacturer: icomonManufacturer({ grams: 80125, locked: true, key: 0x5c }),
        })
      )
    ).toMatchObject({ weightKg: 80.125, stable: true });
  });

  it('reads the real Fitdays AAA044 idle frame (captured with nobody on the scale) as zero grams', () => {
    expect(
      decodeIcomon(
        broadcastInput({ manufacturer: REAL_IDLE_FRAME, name: 'AAA044', serviceUuids: ['FFB0'] })
      )
    ).toEqual({
      family: 'icomon',
      weightKg: 0,
      stable: false,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('marks zero grams as self-identifying only when the name or service says so', () => {
    expect(
      decodeIcomon(broadcastInput({ manufacturer: REAL_IDLE_FRAME, name: 'AAA044' }))
        ?.selfIdentifying
    ).toBe(true);
    expect(
      decodeIcomon(broadcastInput({ manufacturer: REAL_IDLE_FRAME, serviceUuids: ['FFB0'] }))
        ?.selfIdentifying
    ).toBe(true);
    expect(decodeIcomon(broadcastInput({ manufacturer: REAL_IDLE_FRAME }))?.selfIdentifying).toBe(
      false
    );
    expect(
      decodeIcomon(broadcastInput({ manufacturer: REAL_IDLE_FRAME, name: 'Headphones' }))
        ?.selfIdentifying
    ).toBe(false);
  });

  it('reads the real Fitdays AAA044 weighing frame (captured at 69.26 kg)', () => {
    expect(
      decodeIcomon(broadcastInput({ manufacturer: REAL_WEIGHING_FRAME, name: 'AAA044' }))
    ).toMatchObject({
      family: 'icomon',
      weightKg: 69.26,
      stable: true,
    });
  });

  it('does not read the real Fitdays AAA044 body measurement frame as a weight', () => {
    expect(
      decodeIcomon(broadcastInput({ manufacturer: REAL_BODY_FRAME, name: 'AAA044' }))
    ).toBeNull();
  });

  it('rejects a frame whose checksum does not match', () => {
    expect(
      decodeIcomon(
        broadcastInput({
          manufacturer: icomonManufacturer({ grams: 72350, locked: true, breakChecksum: true }),
        })
      )
    ).toBeNull();
  });

  it('rejects a kind byte it does not know', () => {
    expect(
      decodeIcomon(broadcastInput({ manufacturer: icomonManufacturer({ grams: 500, type: 0xa3 }) }))
    ).toBeNull();
  });

  it('rejects an advertisement shorter than one frame', () => {
    expect(
      decodeIcomon(
        broadcastInput({ manufacturer: icomonManufacturer({ grams: 72350 }).slice(0, 13) })
      )
    ).toBeNull();
    expect(decodeIcomon(broadcastInput({}))).toBeNull();
  });
});

describe('decodeIcomonImpedance', () => {
  it('reads the real Fitdays AAA044 body measurement frame (captured, 528 ohms)', () => {
    expect(
      decodeIcomonImpedance(broadcastInput({ manufacturer: REAL_BODY_FRAME, name: 'AAA044' }))
    ).toBe(528);
  });

  it('reads no resistance from the real Fitdays AAA044 frame sent when nothing conducted (captured)', () => {
    expect(
      decodeIcomonImpedance(
        broadcastInput({ manufacturer: REAL_NO_RESISTANCE_FRAME, name: 'AAA044' })
      )
    ).toBeNull();
  });

  it('reads no resistance from a weight frame', () => {
    expect(
      decodeIcomonImpedance(broadcastInput({ manufacturer: REAL_WEIGHING_FRAME, name: 'AAA044' }))
    ).toBeNull();
  });

  it('accepts both ends of the plausible range and rejects anything beyond it', () => {
    expect(ICOMON_PLAUSIBLE_OHMS).toEqual({ min: 200, max: 1500 });
    expect(
      decodeIcomonImpedance(broadcastInput({ manufacturer: impedanceManufacturer(200) }))
    ).toBe(200);
    expect(
      decodeIcomonImpedance(broadcastInput({ manufacturer: impedanceManufacturer(1500) }))
    ).toBe(1500);
    expect(
      decodeIcomonImpedance(broadcastInput({ manufacturer: impedanceManufacturer(199) }))
    ).toBeNull();
    expect(
      decodeIcomonImpedance(broadcastInput({ manufacturer: impedanceManufacturer(1501) }))
    ).toBeNull();
    expect(
      decodeIcomonImpedance(broadcastInput({ manufacturer: impedanceManufacturer(0) }))
    ).toBeNull();
  });

  it('rejects a body measurement whose checksum does not match', () => {
    const broken = [...REAL_BODY_FRAME];
    broken[13] = 0xbb;
    expect(decodeIcomonImpedance(broadcastInput({ manufacturer: broken }))).toBeNull();
  });

  it('rejects an advertisement shorter than one frame', () => {
    expect(
      decodeIcomonImpedance(broadcastInput({ manufacturer: REAL_BODY_FRAME.slice(0, 13) }))
    ).toBeNull();
  });
});

describe('readIcomonBodyMeasurement', () => {
  it('reads the resistance of the real Fitdays AAA044 body measurement frame (captured, 528 ohms)', () => {
    expect(
      readIcomonBodyMeasurement(broadcastInput({ manufacturer: REAL_BODY_FRAME, name: 'AAA044' }))
    ).toBe(528);
  });

  it('reads an out-of-range resistance as it is, so a failed measurement can be told from no frame', () => {
    expect(
      readIcomonBodyMeasurement(broadcastInput({ manufacturer: impedanceManufacturer(0) }))
    ).toBe(0);
    expect(
      readIcomonBodyMeasurement(broadcastInput({ manufacturer: impedanceManufacturer(1501) }))
    ).toBe(1501);
  });

  it('reads nothing from a weight frame', () => {
    expect(
      readIcomonBodyMeasurement(
        broadcastInput({ manufacturer: REAL_WEIGHING_FRAME, name: 'AAA044' })
      )
    ).toBeNull();
  });
});

describe('recogniseIcomon', () => {
  it('recognises a named scale from either kind of frame, even with nobody on it', () => {
    expect(recogniseIcomon(broadcastInput({ manufacturer: REAL_IDLE_FRAME, name: 'AAA044' }))).toBe(
      true
    );
    expect(recogniseIcomon(broadcastInput({ manufacturer: REAL_BODY_FRAME, name: 'AAA044' }))).toBe(
      true
    );
  });

  it('does not recognise an unnamed device that merely meets the checksum', () => {
    expect(recogniseIcomon(broadcastInput({ manufacturer: REAL_IDLE_FRAME }))).toBe(false);
  });

  it('recognises through the FFB0 service when the name is missing', () => {
    expect(
      recogniseIcomon(broadcastInput({ manufacturer: REAL_IDLE_FRAME, serviceUuids: ['FFB0'] }))
    ).toBe(true);
  });
});
