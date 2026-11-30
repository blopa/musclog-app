import { base44Decode } from './base44';
import { parseFrame, streamIdentity } from './frameProtocol';

export const OPTICAL_PROBE_MIN_FRAMES = 2;

export type OpticalProbeResult = 'ignored' | 'frame' | 'detected';

export function readOpticalStreamIdentity(text: string): null | string {
  const bytes = base44Decode(text);
  if (!bytes) {
    return null;
  }

  const parsed = parseFrame(bytes);
  return parsed ? streamIdentity(parsed.header) : null;
}

export class OpticalFrameProbe {
  private identity: null | string = null;
  private frames = 0;
  private dismissedIdentity: null | string = null;

  observe(text: string): OpticalProbeResult {
    const identity = readOpticalStreamIdentity(text);
    if (!identity) {
      return 'ignored';
    }

    if (identity !== this.identity) {
      this.identity = identity;
      this.frames = 0;
    }

    this.frames++;

    if (identity === this.dismissedIdentity || this.frames !== OPTICAL_PROBE_MIN_FRAMES) {
      return 'frame';
    }

    return 'detected';
  }

  dismiss(): void {
    this.dismissedIdentity = this.identity;
  }

  reset(): void {
    this.identity = null;
    this.frames = 0;
    this.dismissedIdentity = null;
  }
}
