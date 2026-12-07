import { decodeXiaomi } from '@/utils/scales/broadcast/xiaomi';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';

const STAMP = [0xea, 0x07, 12, 5, 23, 0, 0];

describe('decodeXiaomi', () => {
  it('reads a kilogram weight from 181D with the stable flag', () => {
    expect(
      decodeXiaomi(broadcastInput({ serviceData: { '181D': [0x22, 0x86, 0x38, ...STAMP] } }))
    ).toEqual({
      family: 'xiaomi',
      weightKg: expect.closeTo(72.35, 2),
      stable: true,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads a settling 181D weight as not stable', () => {
    const reading = decodeXiaomi(
      broadcastInput({ serviceData: { '181D': [0x02, 0x86, 0x38, ...STAMP] } })
    );

    expect(reading?.weightKg).toBeCloseTo(72.35, 2);
    expect(reading?.stable).toBe(false);
  });

  it('reads a pound weight from 181D', () => {
    const reading = decodeXiaomi(
      broadcastInput({ serviceData: { '181D': [0x23, 0x4e, 0x3e, ...STAMP] } })
    );

    expect(reading?.weightKg).toBeCloseTo(72.348, 3);
    expect(reading?.stable).toBe(true);
  });

  it('reads a jin weight from 181D as half kilograms', () => {
    const reading = decodeXiaomi(
      broadcastInput({ serviceData: { '181D': [0x10, 0x90, 0x38, ...STAMP] } })
    );

    expect(reading?.weightKg).toBeCloseTo(0x3890 / 100 / 2, 6);
  });

  it('gives a raw zero weight when 181D says the weight was taken off', () => {
    const reading = decodeXiaomi(
      broadcastInput({ serviceData: { '181D': [0xa2, 0x86, 0x38, ...STAMP] } })
    );

    expect(reading).toEqual({
      family: 'xiaomi',
      weightKg: 0,
      stable: true,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('reads a kilogram weight from the 13-byte 181B body composition scale', () => {
    const reading = decodeXiaomi(
      broadcastInput({ serviceData: { '181B': [0x02, 0x26, ...STAMP, 0xf4, 0x01, 0x86, 0x38] } })
    );

    expect(reading?.weightKg).toBeCloseTo(72.35, 2);
    expect(reading?.stable).toBe(true);
  });

  it('reads a settling 181B weight as not stable', () => {
    const reading = decodeXiaomi(
      broadcastInput({ serviceData: { '181B': [0x02, 0x04, ...STAMP, 0, 0, 0x86, 0x38] } })
    );

    expect(reading?.weightKg).toBeCloseTo(72.35, 2);
    expect(reading?.stable).toBe(false);
  });

  it('reads a pound weight from 181B', () => {
    const reading = decodeXiaomi(
      broadcastInput({ serviceData: { '181B': [0x03, 0x20, ...STAMP, 0, 0, 0x4e, 0x3e] } })
    );

    expect(reading?.weightKg).toBeCloseTo(72.348, 3);
    expect(reading?.stable).toBe(true);
  });

  it('gives a raw zero weight from 181B when the weight was taken off', () => {
    const reading = decodeXiaomi(
      broadcastInput({ serviceData: { '181B': [0x02, 0xa0, ...STAMP, 0, 0, 0x86, 0x38] } })
    );

    expect(reading?.weightKg).toBe(0);
  });

  it('ignores a 181D frame of the wrong length and reads 181B instead', () => {
    const reading = decodeXiaomi(
      broadcastInput({
        serviceData: {
          '181D': [0x22, 0x86, 0x38],
          '181B': [0x02, 0x26, ...STAMP, 0xf4, 0x01, 0x86, 0x38],
        },
      })
    );

    expect(reading?.weightKg).toBeCloseTo(72.35, 2);
  });

  it('returns null for a 181D frame that is not 10 bytes', () => {
    expect(
      decodeXiaomi(broadcastInput({ serviceData: { '181D': [0x22, 0x86, 0x38, ...STAMP, 0] } }))
    ).toBeNull();
  });

  it('returns null for a 181B frame that is not 13 bytes', () => {
    expect(
      decodeXiaomi(broadcastInput({ serviceData: { '181B': [0x02, 0x26, 0x86, 0x38] } }))
    ).toBeNull();
  });

  it('returns null without Xiaomi service data', () => {
    expect(decodeXiaomi(broadcastInput({ manufacturer: [0x06, 0x00, 0x01, 0x02] }))).toBeNull();
  });

  it('reads the service data whatever the company identifier, as the Swift does', () => {
    const reading = decodeXiaomi(
      broadcastInput({
        manufacturer: [0x4c, 0x00],
        serviceData: { '181D': [0x22, 0x86, 0x38, ...STAMP] },
      })
    );

    expect(reading?.weightKg).toBeCloseTo(72.35, 2);
  });
});
