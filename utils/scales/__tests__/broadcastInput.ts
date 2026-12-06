import type { BroadcastInput } from '@/utils/scales/broadcast/types';

export interface BroadcastInputParts {
  manufacturer?: readonly number[];
  name?: string;
  serviceData?: Record<string, readonly number[]>;
  serviceUuids?: readonly string[];
}

export function broadcastInput(parts: BroadcastInputParts = {}): BroadcastInput {
  const manufacturer = Uint8Array.from(parts.manufacturer ?? []);
  const hasCompany = manufacturer.length >= 2;

  return {
    localName: (parts.name ?? '').trim(),
    manufacturer,
    companyId: hasCompany ? manufacturer[0] | (manufacturer[1] << 8) : 0,
    body: hasCompany ? manufacturer.slice(2) : new Uint8Array(0),
    serviceData: new Map(
      Object.entries(parts.serviceData ?? {}).map(([uuid, bytes]) => [
        uuid.toUpperCase(),
        Uint8Array.from(bytes),
      ])
    ),
    serviceUuids: parts.serviceUuids ?? [],
  };
}
