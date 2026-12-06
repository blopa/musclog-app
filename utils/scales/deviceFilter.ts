export interface DeviceFilterTarget {
  address: string;
  label: string;
  adapterName: string | null;
}

const SEPARATORS = /[:\-_\s]/g;

export function matchesDeviceFilter(query: string, device: DeviceFilterTarget): boolean {
  const trimmed = query.trim().toLowerCase();
  if (trimmed === '') {
    return true;
  }

  const compact = trimmed.replace(SEPARATORS, '');
  if (compact !== '' && device.address.replace(SEPARATORS, '').toLowerCase().includes(compact)) {
    return true;
  }

  if (device.label.toLowerCase().includes(trimmed)) {
    return true;
  }

  return device.adapterName !== null && device.adapterName.toLowerCase().includes(trimmed);
}

export function filterDevices<T extends DeviceFilterTarget>(
  query: string,
  devices: readonly T[],
  keepAddress: string | null
): T[] {
  return devices.filter(
    (device) => device.address === keepAddress || matchesDeviceFilter(query, device)
  );
}
