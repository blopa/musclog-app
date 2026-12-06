import smartScales from '@/data/smartScales.json';
import { BROADCAST_ADAPTER_NAMES } from '@/utils/scales/broadcast/decodeBroadcast';
import type { BroadcastFamily } from '@/utils/scales/broadcast/types';

type BroadcastEntry = (typeof smartScales.broadcastFamilies)[number];

const families = Object.keys(BROADCAST_ADAPTER_NAMES) as BroadcastFamily[];
const entries: readonly BroadcastEntry[] = smartScales.broadcastFamilies;
const gattAdapters = smartScales.scales.map((scale) => scale.adapter);

describe('smartScales broadcastFamilies', () => {
  it.each(families)('has exactly one entry for %s', (family) => {
    expect(entries.filter((entry) => entry.family === family)).toHaveLength(1);
  });

  it('has no entry for a family that does not exist', () => {
    const known = new Set<string>(families);
    expect(entries.filter((entry) => !known.has(entry.family))).toEqual([]);
  });

  it('lists the families in decoder order', () => {
    expect(entries.map((entry) => entry.family)).toEqual([
      'qnBroadcast',
      'xiaomi',
      'etekcity',
      'okok',
      'yunmai',
      'picooc',
      'lefu',
      'eufy',
      'icomon',
      'scaleUp',
    ]);
  });

  it.each(entries.map((entry) => [entry.family, entry] as const))(
    '%s uses its decoder adapter name',
    (family, entry) => {
      expect(entry.adapter).toBe(BROADCAST_ADAPTER_NAMES[family]);
    }
  );

  it.each(entries.map((entry) => [entry.family, entry] as const))(
    '%s is broadcast-only and needs no key',
    (_family, entry) => {
      expect(entry.mode).toBe('broadcast');
      expect(entry.needsKey).toBe(false);
    }
  );

  it.each(entries.map((entry) => [entry.family, entry] as const))(
    '%s records only a known evidence level and body-fat mode',
    (_family, entry) => {
      expect(['captured', 'synthetic']).toContain(entry.evidence);
      expect(['none', 'impedance']).toContain(entry.bodyFat);
    }
  );

  it('records only the QN broadcast frames and the Fitdays AAA044 frames as captured', () => {
    const captured = entries
      .filter((entry) => entry.evidence === 'captured')
      .map((entry) => entry.family);
    expect(captured).toEqual(['qnBroadcast', 'icomon']);
  });

  it('marks body fat as impedance only for the iComon body-measurement frame', () => {
    const impedance = entries
      .filter((entry) => entry.bodyFat === 'impedance')
      .map((entry) => entry.family);
    expect(impedance).toEqual(['icomon']);
  });

  it('keeps adapter names unique within each list and shares only QN Scale across them', () => {
    const broadcastAdapters = entries.map((entry) => entry.adapter);
    expect(new Set(broadcastAdapters).size).toBe(broadcastAdapters.length);
    expect(new Set(gattAdapters).size).toBe(gattAdapters.length);
    expect(broadcastAdapters.filter((adapter) => gattAdapters.includes(adapter))).toEqual([
      'QN Scale',
    ]);
  });

  it('leaves the scales array at its two GATT entries', () => {
    expect(gattAdapters).toEqual(['QN Scale', 'Standard GATT (BCS/WSS)']);
  });
});
