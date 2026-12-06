import { normalizeBleUuid } from '@/utils/scales/bleUuid';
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
