import type { ScaleAdvertisement } from '@/services/scales/types';

const ICOMON_KEY = 0xa0;
const ICOMON_ADDRESS = [0x11, 0x22, 0x33, 0x44, 0x55, 0x66];
const ICOMON_WEIGHT_KIND = 0xad;
const ICOMON_IMPEDANCE_KIND = 0xa6;
const LOCKED_FLAG = 0x80000000;

function checksumSeed(bytes: number[]): number {
  return bytes.slice(0, 5).reduce((sum, byte) => sum + byte, 0);
}

function icomonFrame(payload: number[]): number[] {
  const body = [...payload, checksumSeed(payload) & 0x1f];

  return [
    0xac,
    ICOMON_KEY,
    ...[...ICOMON_ADDRESS].reverse(),
    ...body.map((byte) => byte ^ ICOMON_KEY),
  ];
}

export function icomonWeightFrame(grams: number, locked: boolean): number[] {
  const value = (locked ? LOCKED_FLAG : 0) + grams;

  return icomonFrame([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff,
    ICOMON_WEIGHT_KIND,
  ]);
}

export function icomonImpedanceFrame(ohms: number): number[] {
  return icomonFrame([(ohms >> 8) & 0xff, ohms & 0xff, 0x00, 0x00, ICOMON_IMPEDANCE_KIND]);
}

export function icomonAdvertisement(
  manufacturer: readonly number[],
  options: { address: string; localName: string | null }
): ScaleAdvertisement {
  return {
    address: options.address,
    name: null,
    localName: options.localName,
    rssi: -55,
    serviceUuids: [],
    manufacturerData: {
      companyId: manufacturer[0] | (manufacturer[1] << 8),
      data: Uint8Array.from(manufacturer.slice(2)),
    },
    serviceData: [],
    rawScanRecord: null,
    seenAt: 0,
  };
}

export function xiaomiAdvertisement(
  weightRaw: number,
  stable: boolean,
  address: string
): ScaleAdvertisement {
  const control = stable ? 0x22 : 0x02;
  const stamp = [0xea, 0x07, 12, 5, 23, 0, 0];

  return {
    address,
    name: null,
    localName: null,
    rssi: -55,
    serviceUuids: ['181D'],
    manufacturerData: null,
    serviceData: [
      {
        uuid: '181D',
        data: Uint8Array.from([control, weightRaw & 0xff, (weightRaw >> 8) & 0xff, ...stamp]),
      },
    ],
    rawScanRecord: null,
    seenAt: 0,
  };
}
