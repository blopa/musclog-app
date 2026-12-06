import { normalizeBleUuid, shortBleUuid } from '@/utils/scales/bleUuid';
import { normalizeUuid } from '@/vendor/ble-scale-sync/shims/bleTypes';

describe('normalizeBleUuid', () => {
  it('expands a 16-bit uuid onto the Bluetooth base uuid', () => {
    expect(normalizeBleUuid('181B')).toBe('0000181b00001000800000805f9b34fb');
  });

  it('expands a 32-bit uuid onto the Bluetooth base uuid', () => {
    expect(normalizeBleUuid('0000181B')).toBe('0000181b00001000800000805f9b34fb');
  });

  it('drops dashes and braces and lowercases a 128-bit uuid', () => {
    expect(normalizeBleUuid('{0000FFE1-0000-1000-8000-00805F9B34FB}')).toBe(
      '0000ffe100001000800000805f9b34fb'
    );
  });

  it('agrees with the vendored adapters on every form', () => {
    for (const uuid of [
      '181b',
      '0000181b',
      '0000181B-0000-1000-8000-00805F9B34FB',
      'FFE1',
      'F000AA11-0451-4000-B000-000000000000',
    ]) {
      expect(normalizeBleUuid(uuid)).toBe(normalizeUuid(uuid));
    }
  });
});

describe('shortBleUuid', () => {
  it('uppercases a 16-bit uuid', () => {
    expect(shortBleUuid('181b')).toBe('181B');
  });

  it('reduces the 8-character Bluetooth-base form to four characters', () => {
    expect(shortBleUuid('0000181B')).toBe('181B');
  });

  it('reduces a full dashed Bluetooth-base uuid to four characters', () => {
    expect(shortBleUuid('0000181B-0000-1000-8000-00805F9B34FB')).toBe('181B');
  });

  it('tolerates braces', () => {
    expect(shortBleUuid('{0000181B-0000-1000-8000-00805F9B34FB}')).toBe('181B');
  });

  it('returns a vendor 128-bit uuid as its normalized uppercase 32-character form', () => {
    expect(shortBleUuid('F000AA11-0451-4000-B000-000000000000')).toBe(
      'F000AA11-0451-4000-B000-000000000000'.replace(/-/g, '')
    );
  });

  it('expands a 32-bit uuid that does not start with 0000 onto the base uuid', () => {
    expect(shortBleUuid('12345678')).toBe('1234567800001000800000805F9B34FB');
  });
});
