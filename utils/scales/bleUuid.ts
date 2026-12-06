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
