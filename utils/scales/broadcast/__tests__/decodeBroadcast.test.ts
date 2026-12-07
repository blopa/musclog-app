import { Buffer } from 'buffer';

import fixture from '@/utils/scales/__tests__/fixtures/qnBroadcastFrames.json';
import { broadcastInput } from '@/utils/scales/__tests__/broadcastInput';
import {
  BROADCAST_ADAPTER_NAMES,
  broadcastInputFrom,
  decodeBroadcast,
  decodeBroadcastBodyMeasurement,
  recogniseBroadcast,
} from '@/utils/scales/broadcast/decodeBroadcast';
import type { BroadcastFamily } from '@/utils/scales/broadcast/types';

type FixtureFrame = { dataHex: string; status: number; weightKg: number };

const QN_COMPANY_ID = 0xffff;
const BLUETOOTH_BASE_UUID = '0000181b-0000-1000-8000-00805f9b34fb';
const VENDOR_UUID = 'F000AA11-0451-4000-B000-000000000000';

function qnFrame(list: FixtureFrame[], predicate: (frame: FixtureFrame) => boolean): number[] {
  const frame = list.find(predicate);
  if (!frame) {
    throw new Error('fixture frame missing');
  }

  return Array.from(Buffer.from(frame.dataHex, 'hex'));
}

const qnInput = (body: number[]) => broadcastInput({ manufacturer: [0xff, 0xff, ...body] });

const settledQn = (): number[] =>
  qnFrame(fixture.lockSequence, (frame) => frame.status === 3 && frame.weightKg === 7.8);
const measuringQn = (): number[] =>
  qnFrame(fixture.shortPress, (frame) => frame.status === 2 && frame.weightKg === 7.15);
const idleQn = (): number[] =>
  qnFrame(fixture.idleAndRamp, (frame) => frame.status === 2 && frame.weightKg === 0);

const STAMP = [0xea, 0x07, 12, 5, 23, 0, 0];
const XIAOMI_181D = (control: number, lo: number, hi: number) => ({
  '181D': [control, lo, hi, ...STAMP],
});

const address = [0x11, 0x22, 0x33, 0x44, 0x55, 0x66];

function sum5(bytes: number[]): number {
  return bytes.slice(0, 5).reduce((acc, byte) => acc + byte, 0);
}

function icomonWeightManufacturer(grams: number, key = 0xa0): number[] {
  const payload = [
    (grams >>> 24) & 0xff,
    (grams >>> 16) & 0xff,
    (grams >>> 8) & 0xff,
    grams & 0xff,
    0xad,
  ];
  payload.push(sum5(payload) & 0x1f);
  return [0xac, key, ...[...address].reverse(), ...payload.map((byte) => byte ^ key)];
}

const REAL_BODY_FRAME = [
  0xac, 0xa0, 0x33, 0x25, 0x2b, 0x5d, 0x85, 0xa0, 0xa2, 0xb0, 0xa0, 0xa2, 0x06, 0xba,
];
const REAL_NO_RESISTANCE_FRAME = [
  0xac, 0xa0, 0x33, 0x25, 0x2b, 0x5d, 0x85, 0xa0, 0xa0, 0xa0, 0xa0, 0xa0, 0x06, 0xa6,
];
const REAL_IDLE_FRAME = [
  0xac, 0xa0, 0x33, 0x25, 0x2b, 0x5d, 0x85, 0xa0, 0xa0, 0x2c, 0xa0, 0xa0, 0x0d, 0xb9,
];

describe('broadcastInputFrom', () => {
  it('rebuilds the manufacturer bytes as little-endian company id plus data', () => {
    const input = broadcastInputFrom({
      name: null,
      localName: null,
      serviceUuids: [],
      manufacturerData: { companyId: 0x1234, data: Uint8Array.from([0xaa, 0xbb]) },
      serviceData: [],
    });

    expect(input.manufacturer).toEqual(Uint8Array.from([0x34, 0x12, 0xaa, 0xbb]));
    expect(input.body).toEqual(Uint8Array.from([0xaa, 0xbb]));
    expect(input.companyId).toBe(0x1234);
  });

  it('returns an empty manufacturer and body with company id 0 when there is no manufacturer data', () => {
    const input = broadcastInputFrom({
      name: null,
      localName: null,
      serviceUuids: [],
      manufacturerData: null,
      serviceData: [],
    });

    expect(input.manufacturer).toEqual(new Uint8Array(0));
    expect(input.body).toEqual(new Uint8Array(0));
    expect(input.companyId).toBe(0);
  });

  it('prefers the local name, trimmed, and falls back to the name', () => {
    const withLocal = broadcastInputFrom({
      name: 'Scale',
      localName: '  AAA044 ',
      serviceUuids: [],
      manufacturerData: null,
      serviceData: [],
    });
    const fromName = broadcastInputFrom({
      name: '  Scale ',
      localName: null,
      serviceUuids: [],
      manufacturerData: null,
      serviceData: [],
    });

    expect(withLocal.localName).toBe('AAA044');
    expect(fromName.localName).toBe('Scale');
  });

  it('shortens Bluetooth-base service data keys and keeps vendor UUIDs in full', () => {
    const input = broadcastInputFrom({
      name: null,
      localName: null,
      serviceUuids: [BLUETOOTH_BASE_UUID, VENDOR_UUID],
      manufacturerData: null,
      serviceData: [
        { uuid: BLUETOOTH_BASE_UUID, data: Uint8Array.from([1]) },
        { uuid: VENDOR_UUID, data: Uint8Array.from([2]) },
      ],
    });

    expect(input.serviceUuids).toEqual(['181B', VENDOR_UUID.replace(/-/g, '')]);
    expect(input.serviceData.get('181B')).toEqual(Uint8Array.from([1]));
    expect(input.serviceData.get(VENDOR_UUID.replace(/-/g, ''))).toEqual(Uint8Array.from([2]));
  });
});

describe('decodeBroadcast', () => {
  it('decodes a settled QN frame as a stable, self-identifying reading', () => {
    expect(decodeBroadcast(qnInput(settledQn()))).toEqual({
      family: 'qnBroadcast',
      weightKg: 7.8,
      stable: true,
      selfIdentifying: true,
      impedanceOhm: null,
    });
  });

  it('decodes a measuring QN frame as not stable', () => {
    expect(decodeBroadcast(qnInput(measuringQn()))).toMatchObject({
      family: 'qnBroadcast',
      weightKg: 7.15,
      stable: false,
    });
  });

  it('accepts a zero QN frame because QN is self-identifying', () => {
    expect(decodeBroadcast(qnInput(idleQn()))).toMatchObject({
      family: 'qnBroadcast',
      weightKg: 0,
      selfIdentifying: true,
    });
  });

  it('rounds weights to three decimal places', () => {
    expect(
      decodeBroadcast(broadcastInput({ serviceData: XIAOMI_181D(0x01, 0x64, 0x00) }))
    ).toMatchObject({
      family: 'xiaomi',
      weightKg: 0.454,
    });
  });

  it('rejects a non-self-identifying reading under 10 kg', () => {
    expect(
      decodeBroadcast(broadcastInput({ manufacturer: icomonWeightManufacturer(5000) }))
    ).toBeNull();
  });

  it('accepts the same weight from a self-identifying family', () => {
    expect(
      decodeBroadcast(
        broadcastInput({ manufacturer: icomonWeightManufacturer(5000), name: 'AAA002' })
      )
    ).toMatchObject({ family: 'icomon', weightKg: 5, selfIdentifying: true });
  });

  it('rejects a non-self-identifying zero reading', () => {
    expect(decodeBroadcast(broadcastInput({ manufacturer: REAL_IDLE_FRAME }))).toBeNull();
  });

  it('rejects any reading over 300 kg, even from a self-identifying family', () => {
    expect(
      decodeBroadcast(broadcastInput({ serviceData: XIAOMI_181D(0x02, 0xff, 0xff) }))
    ).toBeNull();
  });

  it('dispatches a Xiaomi service-data advertisement to the xiaomi family', () => {
    expect(
      decodeBroadcast(broadcastInput({ serviceData: XIAOMI_181D(0x22, 0x86, 0x38) }))
    ).toMatchObject({
      family: 'xiaomi',
      weightKg: expect.closeTo(72.35, 2),
      stable: true,
    });
  });

  it('returns null for a manufacturer payload shorter than four bytes', () => {
    expect(decodeBroadcast(broadcastInput({ manufacturer: [0xff, 0xff, 0x02] }))).toBeNull();
  });

  it('returns null for an empty advertisement', () => {
    expect(decodeBroadcast(broadcastInput({}))).toBeNull();
  });
});

describe('recogniseBroadcast', () => {
  it('recognises a QN frame as qnBroadcast', () => {
    expect(recogniseBroadcast(qnInput(settledQn()))).toBe('qnBroadcast');
  });

  it('recognises a named iComon body frame as icomon, though it is not a weight', () => {
    expect(
      recogniseBroadcast(broadcastInput({ manufacturer: REAL_BODY_FRAME, name: 'AAA044' }))
    ).toBe('icomon');
  });

  it('returns null for an unrecognised advertisement', () => {
    expect(recogniseBroadcast(broadcastInput({ manufacturer: [1, 2, 3, 4, 5] }))).toBeNull();
  });
});

describe('decodeBroadcastBodyMeasurement', () => {
  it('reads the resistance of a plausible iComon body frame', () => {
    expect(
      decodeBroadcastBodyMeasurement(
        broadcastInput({ manufacturer: REAL_BODY_FRAME, name: 'AAA044' })
      )
    ).toEqual({ family: 'icomon', ohms: 528 });
  });

  it('reports a body frame with no resistance as ohms null', () => {
    expect(
      decodeBroadcastBodyMeasurement(
        broadcastInput({ manufacturer: REAL_NO_RESISTANCE_FRAME, name: 'AAA044' })
      )
    ).toEqual({ family: 'icomon', ohms: null });
  });

  it('returns null for a weight frame or unrelated input', () => {
    expect(decodeBroadcastBodyMeasurement(qnInput(settledQn()))).toBeNull();
    expect(
      decodeBroadcastBodyMeasurement(broadcastInput({ manufacturer: [1, 2, 3, 4, 5] }))
    ).toBeNull();
  });
});

describe('BROADCAST_ADAPTER_NAMES', () => {
  const families: BroadcastFamily[] = [
    'qnBroadcast',
    'xiaomi',
    'etekcity',
    'okok',
    'yunmai',
    'picooc',
    'lefu',
    'eufy',
    'icomon',
    'scaleUp',
  ];

  it('names every family with one non-empty string', () => {
    expect(Object.keys(BROADCAST_ADAPTER_NAMES).sort()).toEqual([...families].sort());
    for (const family of families) {
      expect(BROADCAST_ADAPTER_NAMES[family].trim().length).toBeGreaterThan(0);
    }
  });

  it('names the QN family QN Scale', () => {
    expect(BROADCAST_ADAPTER_NAMES.qnBroadcast).toBe('QN Scale');
  });
});
