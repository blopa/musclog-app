const BLUETOOTH_BASE_SUFFIX = '00001000800000805f9b34fb';

export function normalizeBleUuid(uuid: string): string {
  const stripped = uuid.replace(/[-{}]/g, '').toLowerCase();
  if (stripped.length === 4) {
    return `0000${stripped}${BLUETOOTH_BASE_SUFFIX}`;
  }

  if (stripped.length === 8) {
    return `${stripped}${BLUETOOTH_BASE_SUFFIX}`;
  }

  return stripped;
}

export function shortBleUuid(uuid: string): string {
  const full = normalizeBleUuid(uuid);

  if (full.length === 32 && full.startsWith('0000') && full.endsWith(BLUETOOTH_BASE_SUFFIX)) {
    return full.slice(4, 8).toUpperCase();
  }

  return full.toUpperCase();
}
