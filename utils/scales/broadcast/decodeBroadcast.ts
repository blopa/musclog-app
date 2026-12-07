import { shortBleUuid } from '@/utils/scales/bleUuid';
import { decodeEtekcity } from '@/utils/scales/broadcast/etekcity';
import { decodeEufy } from '@/utils/scales/broadcast/eufy';
import {
  decodeIcomon,
  decodeIcomonImpedance,
  readIcomonBodyMeasurement,
  recogniseIcomon,
} from '@/utils/scales/broadcast/icomon';
import { decodeLefu } from '@/utils/scales/broadcast/lefu';
import { decodeOkok } from '@/utils/scales/broadcast/okok';
import { decodePicooc } from '@/utils/scales/broadcast/picooc';
import { decodeQn } from '@/utils/scales/broadcast/qn';
import { decodeScaleUp } from '@/utils/scales/broadcast/scaleUp';
import type {
  BroadcastAdvertisementParts,
  BroadcastDecoder,
  BroadcastFamily,
  BroadcastInput,
  BroadcastReading,
} from '@/utils/scales/broadcast/types';
import { decodeXiaomi } from '@/utils/scales/broadcast/xiaomi';
import { decodeYunmai } from '@/utils/scales/broadcast/yunmai';

export const BODY_MEASUREMENT_FAMILIES: readonly BroadcastFamily[] = ['icomon'];

export const BROADCAST_WEIGHT_KG = { min: 10, max: 300 } as const;

const MIN_MANUFACTURER_BYTES = 4;
const WEIGHT_PRECISION = 1000;

export const BROADCAST_ADAPTER_NAMES: Record<BroadcastFamily, string> = {
  qnBroadcast: 'QN Scale',
  xiaomi: 'Xiaomi Mi Scale',
  etekcity: 'Etekcity',
  okok: 'OKOK / Chipsea',
  yunmai: 'Yunmai',
  picooc: 'PICOOC',
  lefu: 'Sinocare / IFIT',
  eufy: 'Eufy',
  icomon: 'Fitdays / iComon',
  scaleUp: 'Scale Up',
};

const MANUFACTURER_DECODERS: readonly BroadcastDecoder[] = [
  decodeQn,
  decodeEtekcity,
  decodeOkok,
  decodeYunmai,
  decodePicooc,
  decodeLefu,
  decodeEufy,
  decodeIcomon,
  decodeScaleUp,
];

export function broadcastInputFrom(parts: BroadcastAdvertisementParts): BroadcastInput {
  const { manufacturerData } = parts;
  const body = manufacturerData?.data ?? new Uint8Array(0);
  const companyId = manufacturerData?.companyId ?? 0;
  const manufacturer = manufacturerData
    ? Uint8Array.from([companyId & 0xff, (companyId >> 8) & 0xff, ...body])
    : new Uint8Array(0);

  return {
    localName: (parts.localName ?? parts.name ?? '').trim(),
    manufacturer,
    companyId,
    body,
    serviceData: new Map(parts.serviceData.map((entry) => [shortBleUuid(entry.uuid), entry.data])),
    serviceUuids: parts.serviceUuids.map(shortBleUuid),
  };
}

function readingsIn(input: BroadcastInput): BroadcastReading[] {
  const found: BroadcastReading[] = [];
  const xiaomi = decodeXiaomi(input);
  if (xiaomi) {
    found.push(xiaomi);
  }

  if (input.manufacturer.length < MIN_MANUFACTURER_BYTES) {
    return found;
  }

  for (const decode of MANUFACTURER_DECODERS) {
    const reading = decode(input);
    if (reading) {
      found.push(reading);
    }
  }

  return found;
}

function isPlausible(reading: BroadcastReading): boolean {
  const { weightKg, selfIdentifying } = reading;
  if (!Number.isFinite(weightKg)) {
    return false;
  }

  if (weightKg === 0) {
    return selfIdentifying;
  }

  if (weightKg > BROADCAST_WEIGHT_KG.max) {
    return false;
  }

  return selfIdentifying || weightKg >= BROADCAST_WEIGHT_KG.min;
}

export function decodeBroadcast(input: BroadcastInput): BroadcastReading | null {
  for (const reading of readingsIn(input)) {
    if (isPlausible(reading)) {
      return {
        ...reading,
        weightKg: Math.round(reading.weightKg * WEIGHT_PRECISION) / WEIGHT_PRECISION,
      };
    }
  }

  return null;
}

export function recogniseBroadcast(input: BroadcastInput): BroadcastFamily | null {
  const reading = readingsIn(input).find((candidate) => candidate.selfIdentifying);
  if (reading) {
    return reading.family;
  }

  return input.manufacturer.length >= MIN_MANUFACTURER_BYTES && recogniseIcomon(input)
    ? 'icomon'
    : null;
}

export type BroadcastBodyMeasurement =
  { family: 'icomon'; ohms: number } | { family: 'icomon'; ohms: null };

export function decodeBroadcastBodyMeasurement(
  input: BroadcastInput
): BroadcastBodyMeasurement | null {
  const raw = readIcomonBodyMeasurement(input);
  if (raw === null) {
    return null;
  }

  return { family: 'icomon', ohms: decodeIcomonImpedance(input) };
}
