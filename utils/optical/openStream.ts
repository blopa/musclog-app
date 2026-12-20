import { planFrameCache } from '@/utils/optical/bench';
import { getOpticalPreset, type OpticalPresetId } from '@/utils/optical/presets';
import { newOpticalSessionId, OpticalStream } from '@/utils/optical/senderSession';

export function openOpticalStream(container: Uint8Array, presetId: OpticalPresetId) {
  const preset = getOpticalPreset(presetId);
  const stream = new OpticalStream(container, preset, newOpticalSessionId());
  const plan = planFrameCache(stream.k, preset.moduleCount);

  return { plan, preset, stream };
}
