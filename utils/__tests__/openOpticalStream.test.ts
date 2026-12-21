import { planFrameCache } from '@/utils/optical/bench';
import { DEFAULT_OPTICAL_PRESET_ID, getOpticalPreset } from '@/utils/optical/presets';
import { OpticalStream } from '@/utils/optical/senderSession';
import { openOpticalStream } from '@/utils/optical/openStream';

describe('openOpticalStream', () => {
  it('builds the stream and frame-cache plan for the chosen preset', () => {
    const container = new Uint8Array(600).map((_, index) => index % 251);
    const presetId = DEFAULT_OPTICAL_PRESET_ID[0];

    const { plan, preset, stream } = openOpticalStream(container, presetId);

    expect(preset).toEqual(getOpticalPreset(presetId));
    expect(stream).toBeInstanceOf(OpticalStream);
    expect(stream.totalLen).toBe(container.length);
    expect(plan).toEqual(planFrameCache(stream.k, preset.moduleCount));
  });
});
