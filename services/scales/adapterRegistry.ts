import smartScales from '@/data/smartScales.json';
import type { ScaleAdapter } from '@/vendor/ble-scale-sync/src/interfaces/scale-adapter';
import { registerExclusionRegistry } from '@/vendor/ble-scale-sync/src/scales/derived-excludes';
import { QnScaleAdapter } from '@/vendor/ble-scale-sync/src/scales/qn-scale';
import { StandardGattScaleAdapter } from '@/vendor/ble-scale-sync/src/scales/standard-gatt';

const ADAPTER_FACTORIES: Record<string, () => ScaleAdapter> = {
  'QN Scale': () => new QnScaleAdapter(),
  'Standard GATT (BCS/WSS)': () => new StandardGattScaleAdapter(),
};

export const SUPPORTED_ADAPTER_NAMES: readonly string[] = smartScales.scales.map(
  (scale) => scale.adapter
);

export function createScaleAdapters(): ScaleAdapter[] {
  const adapters = SUPPORTED_ADAPTER_NAMES.map((name) => {
    const create = ADAPTER_FACTORIES[name];
    if (!create) {
      throw new Error(`no adapter factory for ${name}`);
    }

    return create();
  });
  registerExclusionRegistry(adapters);

  return adapters;
}
