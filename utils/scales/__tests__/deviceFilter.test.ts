import { type DeviceFilterTarget, filterDevices, matchesDeviceFilter } from '../deviceFilter';

const device: DeviceFilterTarget = {
  address: 'ED:67:39:4A:B7:6B',
  label: 'QN-Scale',
  adapterName: 'QN',
};

const other: DeviceFilterTarget = {
  address: 'AA:BB:CC:DD:EE:FF',
  label: 'Headphones',
  adapterName: null,
};

describe('matchesDeviceFilter', () => {
  it('matches a full colon-separated MAC address', () => {
    expect(matchesDeviceFilter('ED:67:39:4A:B7:6B', device)).toBe(true);
  });

  it('matches a MAC address without separators', () => {
    expect(matchesDeviceFilter('ed67394ab76b', device)).toBe(true);
  });

  it('matches a partial MAC address with or without separators', () => {
    expect(matchesDeviceFilter('ed6739', device)).toBe(true);
    expect(matchesDeviceFilter('ED:67:39', device)).toBe(true);
    expect(matchesDeviceFilter('4a-b7-6b', device)).toBe(true);
  });

  it('ignores case in the address', () => {
    expect(matchesDeviceFilter('ed:67:39', device)).toBe(true);
    expect(matchesDeviceFilter('ED:67:39', device)).toBe(true);
  });

  it('matches part of the device label', () => {
    expect(matchesDeviceFilter('qn-scale', device)).toBe(true);
    expect(matchesDeviceFilter('SCALE', device)).toBe(true);
  });

  it('matches the adapter name', () => {
    expect(matchesDeviceFilter('qn', other)).toBe(false);
    expect(matchesDeviceFilter('QN', device)).toBe(true);
  });

  it('matches everything for an empty or whitespace-only query', () => {
    expect(matchesDeviceFilter('', device)).toBe(true);
    expect(matchesDeviceFilter('   ', other)).toBe(true);
  });

  it('does not match a separator-only query against every address', () => {
    expect(matchesDeviceFilter(':', other)).toBe(false);
  });

  it('does not match when nothing fits', () => {
    expect(matchesDeviceFilter('zzzz', device)).toBe(false);
  });
});

describe('filterDevices', () => {
  const devices = [
    { ...other, id: 1 },
    { ...device, id: 2 },
    { address: '11:22:33:44:55:66', label: 'Kettle', adapterName: null, id: 3 },
  ];

  it('returns every device for an empty query', () => {
    expect(filterDevices('', devices, null)).toEqual(devices);
  });

  it('returns only matching devices, in input order', () => {
    expect(filterDevices('6', devices, null).map((item) => item.id)).toEqual([2, 3]);
    expect(filterDevices('scale', devices, null).map((item) => item.id)).toEqual([2]);
  });

  it('returns an empty list when nothing matches and nothing is kept', () => {
    expect(filterDevices('zzzz', devices, null)).toEqual([]);
  });

  it('keeps the selected device visible when the query matches nothing', () => {
    expect(filterDevices('zzzz', devices, 'ED:67:39:4A:B7:6B').map((item) => item.id)).toEqual([2]);
  });

  it('does not duplicate the kept device when it also matches', () => {
    expect(filterDevices('ed6739', devices, 'ED:67:39:4A:B7:6B').map((item) => item.id)).toEqual([
      2,
    ]);
  });

  it('keeps input order when the kept device is not the first match', () => {
    expect(filterDevices('kettle', devices, 'AA:BB:CC:DD:EE:FF').map((item) => item.id)).toEqual([
      1, 3,
    ]);
  });
});
