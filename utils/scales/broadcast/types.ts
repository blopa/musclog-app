export type BroadcastFamily =
  | 'xiaomi'
  | 'qnBroadcast'
  | 'etekcity'
  | 'okok'
  | 'yunmai'
  | 'picooc'
  | 'lefu'
  | 'eufy'
  | 'icomon'
  | 'scaleUp';

export interface BroadcastInput {
  localName: string;
  manufacturer: Uint8Array;
  companyId: number;
  body: Uint8Array;
  serviceData: ReadonlyMap<string, Uint8Array>;
  serviceUuids: readonly string[];
}

export interface BroadcastReading {
  family: BroadcastFamily;
  weightKg: number;
  stable: boolean | null;
  selfIdentifying: boolean;
  impedanceOhm: number | null;
}

export type BroadcastDecoder = (input: BroadcastInput) => BroadcastReading | null;

export interface BroadcastAdvertisementParts {
  name: string | null;
  localName: string | null;
  serviceUuids: readonly string[];
  manufacturerData: { companyId: number; data: Uint8Array } | null;
  serviceData: readonly { uuid: string; data: Uint8Array }[];
}
