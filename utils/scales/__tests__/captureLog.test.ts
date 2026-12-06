import {
  advertisementFromScan,
  buildCaptureFile,
  bytesToHex,
  captureFileName,
  gattEvent,
  isNewAdvertisementInfo,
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
    });
  });
});
