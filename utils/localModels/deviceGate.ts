import { LOCAL_MODEL_MIN_RAM_BYTES } from '@/constants/localModels';

export type DeviceGateInput = {
  platform: 'ios' | 'android' | 'web' | string;
  totalMemoryBytes: number | null | undefined;
  cpuArchitectures: readonly string[] | null | undefined;
  minRamBytes?: number;
};

export type DeviceGateResult = { ok: true } | { ok: false; reason: 'platform' | 'cpu' | 'ram' };

export function evaluateLocalModelDevice(input: DeviceGateInput): DeviceGateResult {
  if (input.platform !== 'ios' && input.platform !== 'android') {
    return { ok: false, reason: 'platform' };
  }

  const architectures = input.cpuArchitectures ?? [];
  if (architectures.length > 0 && !architectures.some((name) => name.startsWith('arm64'))) {
    return { ok: false, reason: 'cpu' };
  }

  const min = input.minRamBytes ?? LOCAL_MODEL_MIN_RAM_BYTES;
  if (
    typeof input.totalMemoryBytes === 'number' &&
    input.totalMemoryBytes > 0 &&
    input.totalMemoryBytes < min
  ) {
    return { ok: false, reason: 'ram' };
  }

  return { ok: true };
}
