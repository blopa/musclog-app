import {
  advertisementFromScan,
  buildCaptureFile,
  bytesToHex,
  captureFileName,
  gattEvent,
  isNewAdvertisementInfo,
  parseLiveProfile,
  serializeCaptureFile,
  summarizeCapture,
  type CapturedAdvertisement,
  type CaptureAdvertisementSource,
} from '@/utils/scales/captureLog';

const meta = {
  platform: 'android',
  osVersion: '16',
  appVersion: '2.19.0',
  startedAt: 0,
  label: null,
};

describe('bytesToHex', () => {
  it('returns an empty string for empty input', () => {
    expect(bytesToHex(new Uint8Array([]))).toBe('');
  });

  it('writes lowercase hex without separators', () => {
    expect(bytesToHex(new Uint8Array([0x00, 0x0f, 0xab, 0xff]))).toBe('000fabff');
  });
});

describe('advertisementFromScan', () => {
  const base: CaptureAdvertisementSource = {
    address: 'AA:BB',
    name: 'Scale',
    localName: null,
    rssi: -60,
    serviceUuids: [],
    manufacturerData: null,
    serviceData: [],
    rawScanRecord: null,
  };

  it('keeps the address, name, local name, rssi and time and reads manufacturer data', () => {
    const advertisement = advertisementFromScan(
      { ...base, manufacturerData: { companyId: 65535, data: new Uint8Array([0xaa, 0xbb]) } },
      100
    );
    expect(advertisement).toEqual({
      type: 'advertisement',
      atMs: 100,
      address: 'AA:BB',
      name: 'Scale',
      localName: null,
      rssi: -60,
      serviceUuids: [],
      manufacturerData: { companyId: 65535, dataHex: 'aabb' },
      serviceData: [],
      rawScanRecordHex: null,
    });
  });

  it('returns null manufacturer data when the device has none', () => {
    expect(advertisementFromScan(base, 0).manufacturerData).toBeNull();
  });

  it('reads service data and lowercases its uuids', () => {
    const advertisement = advertisementFromScan(
      {
        ...base,
        serviceData: [
          { uuid: '0000FFF0-0000-1000-8000-00805F9B34FB', data: new Uint8Array([0x01, 0x02]) },
          { uuid: '0000181D-0000-1000-8000-00805F9B34FB', data: new Uint8Array([0x7f]) },
        ],
      },
      0
    );
    expect(advertisement.serviceData).toEqual([
      { uuid: '0000fff0-0000-1000-8000-00805f9b34fb', dataHex: '0102' },
      { uuid: '0000181d-0000-1000-8000-00805f9b34fb', dataHex: '7f' },
    ]);
  });

  it('lowercases service uuids and reads the raw scan record', () => {
    const advertisement = advertisementFromScan(
      {
        ...base,
        serviceUuids: ['0000FFF0-0000-1000-8000-00805F9B34FB'],
        rawScanRecord: new Uint8Array([0x02, 0x01]),
        rssi: null,
      },
      0
    );
    expect(advertisement.serviceUuids).toEqual(['0000fff0-0000-1000-8000-00805f9b34fb']);
    expect(advertisement.rawScanRecordHex).toBe('0201');
    expect(advertisement.rssi).toBeNull();
  });
});

describe('isNewAdvertisementInfo', () => {
  const base: CapturedAdvertisement = {
    type: 'advertisement',
    atMs: 1000,
    address: 'AA',
    name: 'Scale',
    localName: null,
    rssi: -60,
    serviceUuids: [],
    manufacturerData: { companyId: 1, dataHex: 'aa' },
    serviceData: [],
    rawScanRecordHex: null,
  };

  it('is true when there is no previous advertisement', () => {
    expect(isNewAdvertisementInfo(undefined, base, 5000)).toBe(true);
  });

  it('ignores a change in rssi alone', () => {
    expect(isNewAdvertisementInfo(base, { ...base, atMs: 1100, rssi: -40 }, 5000)).toBe(false);
  });

  it('is true when manufacturer bytes change', () => {
    expect(
      isNewAdvertisementInfo(
        base,
        { ...base, atMs: 1100, manufacturerData: { companyId: 1, dataHex: 'ab' } },
        5000
      )
    ).toBe(true);
  });

  it('is true for identical content once minRepeatMs has passed', () => {
    expect(isNewAdvertisementInfo(base, { ...base, atMs: 6000 }, 5000)).toBe(true);
    expect(isNewAdvertisementInfo(base, { ...base, atMs: 5999 }, 5000)).toBe(false);
  });
});

describe('gattEvent', () => {
  it('builds a gatt event with only the given fields', () => {
    expect(gattEvent('AA', 5, 'read', { uuid: '2a19', hex: '64' })).toEqual({
      type: 'gatt',
      atMs: 5,
      address: 'AA',
      kind: 'read',
      uuid: '2a19',
      hex: '64',
    });
    expect(gattEvent('AA', 5, 'connect')).toEqual({
      type: 'gatt',
      atMs: 5,
      address: 'AA',
      kind: 'connect',
    });
  });
});

describe('buildCaptureFile and serializeCaptureFile', () => {
  it('round trips through JSON with a trailing newline', () => {
    const events = [gattEvent('AA', 1, 'note', { message: 'start' })];
    const file = buildCaptureFile(meta, events);
    expect(file.format).toBe('musclog-scale-capture');
    expect(file.version).toBe(1);
    const text = serializeCaptureFile(file);
    expect(text.endsWith('}\n')).toBe(true);
    expect(JSON.parse(text)).toEqual(file);
  });
});

describe('captureFileName', () => {
  it('formats the start time in UTC', () => {
    expect(captureFileName(Date.UTC(2026, 11, 6, 7, 5, 9))).toBe(
      'musclog-scale-capture-20261206-070509.json'
    );
  });
});

describe('summarizeCapture', () => {
  it('counts events, addresses and sorted distinct names', () => {
    const advertisement = (
      address: string,
      name: string | null,
      localName: string | null
    ): CapturedAdvertisement => ({
      type: 'advertisement',
      atMs: 0,
      address,
      name,
      localName,
      rssi: null,
      serviceUuids: [],
      manufacturerData: null,
      serviceData: [],
      rawScanRecordHex: null,
    });
    const file = buildCaptureFile(meta, [
      advertisement('AA', 'Zeta', null),
      advertisement('AA', 'Zeta', null),
      advertisement('BB', null, 'Alpha'),
      advertisement('CC', null, null),
      gattEvent('BB', 2, 'connect'),
    ]);
    expect(summarizeCapture(file)).toEqual({
      advertisements: 4,
      gattEvents: 1,
      addresses: 3,
      named: ['Alpha', 'Zeta'],
      readings: 0,
    });
  });

  it('counts only result readings', () => {
    const file = buildCaptureFile(meta, [
      gattEvent('AA', 1, 'reading', { message: 'live', values: { weightKg: 70.5 } }),
      gattEvent('AA', 2, 'reading', { message: 'result', values: { weightKg: 70.5 } }),
      gattEvent('AA', 3, 'note', { message: 'result' }),
    ]);
    expect(summarizeCapture(file).readings).toBe(1);
  });
});

describe('reading events', () => {
  it('carries typed values on a reading event', () => {
    expect(
      gattEvent('AA', 9, 'reading', {
        message: 'result',
        values: { weightKg: 71.2, impedanceOhm: null, adapter: 'QN' },
      })
    ).toEqual({
      type: 'gatt',
      atMs: 9,
      address: 'AA',
      kind: 'reading',
      message: 'result',
      values: { weightKg: 71.2, impedanceOhm: null, adapter: 'QN' },
    });
  });
});

describe('parseLiveProfile', () => {
  it('accepts whole-number height and age with a chosen sex', () => {
    expect(parseLiveProfile(' 180 ', '35', 'male')).toEqual({
      heightCm: 180,
      age: 35,
      sex: 'male',
    });
  });

  it('rejects an empty or missing sex', () => {
    expect(parseLiveProfile('180', '35', null)).toBeNull();
  });

  it('rejects heights outside 100..250 cm', () => {
    expect(parseLiveProfile('99', '35', 'female')).toBeNull();
    expect(parseLiveProfile('251', '35', 'female')).toBeNull();
    expect(parseLiveProfile('100', '35', 'female')).not.toBeNull();
    expect(parseLiveProfile('250', '35', 'female')).not.toBeNull();
  });

  it('rejects ages outside 5..120 years', () => {
    expect(parseLiveProfile('180', '4', 'male')).toBeNull();
    expect(parseLiveProfile('180', '121', 'male')).toBeNull();
    expect(parseLiveProfile('180', '5', 'male')).not.toBeNull();
    expect(parseLiveProfile('180', '120', 'male')).not.toBeNull();
  });

  it('rejects text that is not a plain number', () => {
    expect(parseLiveProfile('18o', '35', 'male')).toBeNull();
    expect(parseLiveProfile('', '35', 'male')).toBeNull();
    expect(parseLiveProfile('180', '-3', 'male')).toBeNull();
  });

  it('leaves the weight out when the weight text is empty or blank', () => {
    expect(parseLiveProfile('180', '35', 'male', '')).not.toHaveProperty('lastKnownWeightKg');
    expect(parseLiveProfile('180', '35', 'male', '   ')).not.toHaveProperty('lastKnownWeightKg');
  });

  it('includes a weight inside the scale range', () => {
    expect(parseLiveProfile('180', '35', 'male', ' 78.5 ')).toEqual({
      heightCm: 180,
      age: 35,
      sex: 'male',
      lastKnownWeightKg: 78.5,
    });
  });

  it('rejects a weight below, above or not a plain number', () => {
    expect(parseLiveProfile('180', '35', 'male', '19.9')).toBeNull();
    expect(parseLiveProfile('180', '35', 'male', '300.1')).toBeNull();
    expect(parseLiveProfile('180', '35', 'male', '7o')).toBeNull();
    expect(parseLiveProfile('180', '35', 'male', '-70')).toBeNull();
  });
});
