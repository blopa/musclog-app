import { Buffer } from 'buffer';

export interface CaptureAdvertisementSource {
  address: string;
  name: string | null;
  localName: string | null;
  rssi: number | null;
  serviceUuids: string[];
  manufacturerData: { companyId: number; data: Uint8Array } | null;
  serviceData: { uuid: string; data: Uint8Array }[];
  rawScanRecord: Uint8Array | null;
}

export interface CapturedAdvertisement {
  type: 'advertisement';
  atMs: number;
  address: string;
  name: string | null;
  localName: string | null;
  rssi: number | null;
  serviceUuids: string[];
  manufacturerData: { companyId: number; dataHex: string } | null;
  serviceData: { uuid: string; dataHex: string }[];
  rawScanRecordHex: string | null;
}

export type GattEventKind =
  | 'connect'
  | 'service'
  | 'characteristic'
  | 'read'
  | 'write'
  | 'notify'
  | 'disconnect'
  | 'error'
  | 'note';

export interface CapturedGattEvent {
  type: 'gatt';
  atMs: number;
  address: string;
  kind: GattEventKind;
  serviceUuid?: string;
  uuid?: string;
  properties?: string[];
  hex?: string;
  withResponse?: boolean;
  message?: string;
}

export type CapturedEvent = CapturedAdvertisement | CapturedGattEvent;

export interface CaptureMeta {
  platform: string;
  osVersion: string | null;
  appVersion: string | null;
  startedAt: number;
  label: string | null;
}

export interface CaptureFile {
  format: 'musclog-scale-capture';
  version: 1;
  meta: CaptureMeta;
  events: CapturedEvent[];
}

export function bytesToHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('hex');
}

export function advertisementFromScan(
  source: CaptureAdvertisementSource,
  atMs: number
): CapturedAdvertisement {
  return {
    type: 'advertisement',
    atMs,
    address: source.address,
    name: source.name,
    localName: source.localName,
    rssi: source.rssi,
    serviceUuids: source.serviceUuids.map((uuid) => uuid.toLowerCase()),
    manufacturerData: source.manufacturerData
      ? {
          companyId: source.manufacturerData.companyId,
          dataHex: bytesToHex(source.manufacturerData.data),
        }
      : null,
    serviceData: source.serviceData.map((entry) => ({
      uuid: entry.uuid.toLowerCase(),
      dataHex: bytesToHex(entry.data),
    })),
    rawScanRecordHex: source.rawScanRecord ? bytesToHex(source.rawScanRecord) : null,
  };
}

export function isNewAdvertisementInfo(
  previous: CapturedAdvertisement | undefined,
  next: CapturedAdvertisement,
  minRepeatMs: number
): boolean {
  if (!previous) {
    return true;
  }

  if (next.atMs - previous.atMs >= minRepeatMs) {
    return true;
  }

  return (
    previous.name !== next.name ||
    previous.localName !== next.localName ||
    JSON.stringify(previous.manufacturerData) !== JSON.stringify(next.manufacturerData) ||
    JSON.stringify(previous.serviceData) !== JSON.stringify(next.serviceData) ||
    JSON.stringify(previous.serviceUuids) !== JSON.stringify(next.serviceUuids) ||
    previous.rawScanRecordHex !== next.rawScanRecordHex
  );
}

export function gattEvent(
  address: string,
  atMs: number,
  kind: GattEventKind,
  fields: Partial<Omit<CapturedGattEvent, 'type' | 'atMs' | 'address' | 'kind'>> = {}
): CapturedGattEvent {
  return { type: 'gatt', atMs, address, kind, ...fields };
}

export function buildCaptureFile(meta: CaptureMeta, events: readonly CapturedEvent[]): CaptureFile {
  return {
    format: 'musclog-scale-capture',
    version: 1,
    meta,
    events: [...events],
  };
}

export function serializeCaptureFile(file: CaptureFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}

export function captureFileName(startedAt: number): string {
  const date = new Date(startedAt);
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}`;
  const time = `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}`;
  return `musclog-scale-capture-${day}-${time}.json`;
}

export function summarizeCapture(file: CaptureFile): {
  advertisements: number;
  gattEvents: number;
  addresses: number;
  named: string[];
} {
  let advertisements = 0;
  let gattEvents = 0;
  const addresses = new Set<string>();
  const named = new Set<string>();

  for (const event of file.events) {
    addresses.add(event.address);
    if (event.type === 'advertisement') {
      advertisements += 1;
      const label = event.localName ?? event.name;
      if (label) {
        named.add(label);
      }
    } else {
      gattEvents += 1;
    }
  }

  return {
    advertisements,
    gattEvents,
    addresses: addresses.size,
    named: [...named].sort(),
  };
}
