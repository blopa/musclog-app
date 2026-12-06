import { parseLedgerPayload, serializeLedgerPayload } from '@/utils/scales/ledgerPayload';
import type { FinalWeighIn } from '@/utils/scales/types';

const READING: FinalWeighIn = {
  adapter: 'QN Scale',
  measuredAt: 1_700_000_000_000,
  fromScaleClock: true,
  fromMemory: false,
  weightKg: 78.4,
  impedanceOhm: 512,
  composition: {
    bodyFat: { value: 18.2, method: 'measured' },
    muscleMass: { value: 34.1, method: 'scaleEstimate' },
  },
  userSlot: 2,
};

const WITHOUT_COMPOSITION: FinalWeighIn = {
  ...READING,
  impedanceOhm: null,
  composition: {},
  userSlot: null,
};

function payloadWith(changes: Record<string, unknown>): string {
  return JSON.stringify({ ...JSON.parse(serializeLedgerPayload(READING)), ...changes });
}

describe('ledger payload', () => {
  it('round trips a reading with composition', () => {
    expect(parseLedgerPayload(serializeLedgerPayload(READING))).toEqual(READING);
  });

  it('round trips a reading without composition', () => {
    expect(parseLedgerPayload(serializeLedgerPayload(WITHOUT_COMPOSITION))).toEqual(
      WITHOUT_COMPOSITION
    );
  });

  it('refuses to serialize a reading that carries the scale device id', () => {
    const withDevice = {
      ...READING,
      scaleDeviceId: 'AA:BB:CC:DD:EE:FF',
    } as unknown as FinalWeighIn;

    expect(() => serializeLedgerPayload(withDevice)).toThrow();
  });

  it('keeps impedance and user slot as null', () => {
    const parsed = parseLedgerPayload(serializeLedgerPayload(WITHOUT_COMPOSITION));

    expect(parsed?.impedanceOhm).toBeNull();
    expect(parsed?.userSlot).toBeNull();
  });

  it('parses an empty composition to an empty object', () => {
    expect(parseLedgerPayload(serializeLedgerPayload(WITHOUT_COMPOSITION))?.composition).toEqual(
      {}
    );
  });

  it('returns null for text that is not JSON', () => {
    expect(parseLedgerPayload('{not json')).toBeNull();
  });

  it('returns null for an unknown measurement method', () => {
    const payload = payloadWith({
      composition: { bodyFat: { value: 18.2, method: 'guessed' } },
    });

    expect(parseLedgerPayload(payload)).toBeNull();
  });

  it('returns null when the weight is missing or not finite', () => {
    const { weightKg: _weight, ...withoutWeight } = JSON.parse(serializeLedgerPayload(READING));

    expect(parseLedgerPayload(JSON.stringify(withoutWeight))).toBeNull();
    expect(parseLedgerPayload(payloadWith({ weightKg: null }))).toBeNull();
    expect(parseLedgerPayload(payloadWith({ weightKg: 'NaN' }))).toBeNull();
  });

  it('returns null for a key the payload does not define', () => {
    expect(parseLedgerPayload(payloadWith({ scaleDeviceId: 'AA:BB' }))).toBeNull();
  });

  it('returns null for a composition metric that does not exist', () => {
    const payload = payloadWith({
      composition: { fatPercent: { value: 18.2, method: 'measured' } },
    });

    expect(parseLedgerPayload(payload)).toBeNull();
  });
});
