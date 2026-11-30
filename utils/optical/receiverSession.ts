import { base44Decode } from './base44';
import { LTDecoder } from './fountain';
import { fnv1a, parseFrame, streamIdentity } from './frameProtocol';

export type OpticalAcceptResult =
  'ignored' | 'reset' | 'accepted' | 'duplicate' | 'complete' | 'checksum-failed';

export interface OpticalReceiverStats {
  streamKey: null | string;
  k: number;
  blockLen: number;
  totalLen: number;
  framesNew: number;
  framesDup: number;
  framesIgnored: number;
  solvedBlocks: number;
  startedAtMs: number;
  lastFrameAtMs: number;
}

const emptyStats = (): OpticalReceiverStats => ({
  streamKey: null,
  k: 0,
  blockLen: 0,
  totalLen: 0,
  framesNew: 0,
  framesDup: 0,
  framesIgnored: 0,
  solvedBlocks: 0,
  startedAtMs: 0,
  lastFrameAtMs: 0,
});

export class OpticalReceiver {
  private decoder: LTDecoder | null = null;
  private container: Uint8Array | null = null;
  private state = emptyStats();
  private lastText: null | string = null;
  private textDups = 0;

  get stats(): Readonly<OpticalReceiverStats> {
    return this.state;
  }

  get isComplete(): boolean {
    return this.container !== null;
  }

  accept(text: string, nowMs: number): OpticalAcceptResult {
    if (this.container !== null) {
      return 'ignored';
    }

    if (text === this.lastText) {
      this.textDups++;
      this.state.framesDup = this.textDups + (this.decoder?.framesDup ?? 0);
      return 'duplicate';
    }

    const bytes = base44Decode(text);
    if (!bytes) {
      this.state.framesIgnored++;
      return 'ignored';
    }

    const parsed = parseFrame(bytes);
    if (!parsed) {
      this.state.framesIgnored++;
      return 'ignored';
    }

    const { header, block } = parsed;
    const key = streamIdentity(header);
    let didReset = false;

    if (!this.decoder || this.state.streamKey !== key) {
      this.decoder = new LTDecoder(header.k, header.blockLen, header.sessionId, header.totalLen);
      this.state = {
        ...emptyStats(),
        streamKey: key,
        k: header.k,
        blockLen: header.blockLen,
        totalLen: header.totalLen,
        startedAtMs: nowMs,
      };
      this.textDups = 0;
      didReset = true;
    }

    this.lastText = text;
    const before = this.decoder.framesNew;
    this.decoder.addFrame(header.seq, block);

    this.state.framesNew = this.decoder.framesNew;
    this.state.framesDup = this.textDups + this.decoder.framesDup;
    this.state.solvedBlocks = this.decoder.solvedCount;
    this.state.lastFrameAtMs = nowMs;

    if (this.decoder.framesNew === before) {
      return 'duplicate';
    }

    if (this.decoder.isComplete) {
      const assembled = this.decoder.assemble();
      if (!assembled || fnv1a(assembled) !== header.payloadFnv) {
        return 'checksum-failed';
      }

      this.container = assembled;
      return 'complete';
    }

    return didReset ? 'reset' : 'accepted';
  }

  takeContainer(): Uint8Array | null {
    return this.container;
  }

  reset(): void {
    this.decoder = null;
    this.container = null;
    this.state = emptyStats();
    this.lastText = null;
    this.textDups = 0;
  }
}
