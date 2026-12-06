import fs from 'fs';
import path from 'path';

import {
  QN_BROADCAST_SEQUENCE,
  QN_GATT_ADVERTISEMENT,
  QN_GATT_CHARACTERISTICS,
  QN_GATT_NOTIFICATIONS,
  UNSUPPORTED_ADVERTISEMENT,
} from '@/services/scales/simulatedScaleData';
import { normalizeUuid } from '@/vendor/ble-scale-sync/shims/bleTypes';

import { AE00_CHARS } from '../../../vendor/ble-scale-sync/tests/fixtures/qn/frames';
import {
  ADVERT_501,
  session as qnFixture,
} from '../../../vendor/ble-scale-sync/tests/fixtures/qn/cs10g-501';

const SCALES_DIR = path.join(__dirname, '..');
const FIXTURE_PATH = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'utils',
  'scales',
  '__tests__',
  'fixtures',
  'qnBroadcastFrames.json'
);
const TRACE_NAME = '501-cs10g-refused-then-b1-slot-2';

type Fixture = {
  idleAndRamp: { atMs: number; dataHex: string; address: string }[];
  lockSequence: { atMs: number; dataHex: string; address: string }[];
};

const hex = (bytes: number[]) => Buffer.from(bytes).toString('hex');

describe('simulated scale data', () => {
  const fixture = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8')) as Fixture;

  it('replays the recorded broadcast frames in order, with the lock sequence re-based after the ramp', () => {
    const ramp = fixture.idleAndRamp;
    const lock = fixture.lockSequence;
    const base = ramp[0]!.atMs;
    const rampLast = ramp[ramp.length - 1]!.atMs - base;
    const expected = [
      ...ramp.map((frame) => ({
        atMs: frame.atMs - base,
        address: frame.address,
        dataHex: frame.dataHex,
      })),
      ...lock.map((frame) => ({
        atMs: rampLast + 500 + (frame.atMs - lock[0]!.atMs),
        address: frame.address,
        dataHex: frame.dataHex,
      })),
    ];

    expect(QN_BROADCAST_SEQUENCE).toHaveLength(expected.length);
    QN_BROADCAST_SEQUENCE.forEach((frame, index) => {
      expect(frame.atMs).toBe(expected[index]!.atMs);
      expect(frame.address).toBe(expected[index]!.address);
      expect(hex(frame.data)).toBe(expected[index]!.dataHex);
    });
  });

  it('copies the QN advertisement and characteristics of the captured session', () => {
    expect(QN_GATT_ADVERTISEMENT).toEqual({
      localName: ADVERT_501.localName,
      address: ADVERT_501.address,
      serviceUuids: ADVERT_501.serviceUuids,
      companyId: ADVERT_501.manufacturerData.id,
      data: Array.from(ADVERT_501.manufacturerData.data),
    });
    expect(QN_GATT_CHARACTERISTICS).toEqual(AE00_CHARS.map((uuid) => normalizeUuid(uuid)));
  });

  it('copies every received notification of the captured trace in order', () => {
    const trace = qnFixture.traces[TRACE_NAME]!;
    const expected = trace.steps.flatMap((step) =>
      step.dir === 'rx' ? [{ atMs: step.atMs, uuid: step.uuid ?? 'fff1', hex: step.hex }] : []
    );

    expect(QN_GATT_NOTIFICATIONS).toEqual(expected);
  });

  it('describes an advertisement the QN adapter does not match', () => {
    expect(UNSUPPORTED_ADVERTISEMENT).toEqual({
      localName: 'Headphones',
      address: '02:00:00:00:00:09',
      serviceUuids: ['180a'],
    });
  });

  it('keeps app code free of imports from test folders', () => {
    const files = fs.readdirSync(SCALES_DIR).filter((name) => name.endsWith('.ts'));
    expect(files).toEqual(
      expect.arrayContaining(['simulatedScaleData.ts', 'simulatedScaleRadio.ts'])
    );

    for (const name of files) {
      const source = fs.readFileSync(path.join(SCALES_DIR, name), 'utf8');
      expect(source).not.toContain('__tests__');
      expect(source).not.toContain('vendor/ble-scale-sync/tests');
    }
  });
});
