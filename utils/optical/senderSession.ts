import { base44Encode } from './base44';
import { LTEncoder } from './fountain';
import { fnv1a, type FrameHeader, packFrame } from './frameProtocol';
import { type OpticalPreset } from './presets';

export function newOpticalSessionId(): number {
  return 1 + Math.floor(Math.random() * 0xffff);
}

export const OPTICAL_FOUNTAIN_OVERHEAD = 1.25;

export function estimateStreamSeconds(sourceBlocks: number, fps: number): number {
  return Math.ceil((sourceBlocks * OPTICAL_FOUNTAIN_OVERHEAD) / Math.max(1, fps));
}

export class OpticalStream {
  readonly k: number;
  readonly totalLen: number;
  readonly payloadFnv: number;
  seq = 0;

  private readonly encoder: LTEncoder;
  private readonly headerTemplate: Omit<FrameHeader, 'seq'>;

  constructor(
    payload: Uint8Array,
    readonly preset: OpticalPreset,
    readonly sessionId: number
  ) {
    this.totalLen = payload.length;
    this.payloadFnv = fnv1a(payload);
    this.encoder = new LTEncoder(payload, preset.blockLen, sessionId);
    this.k = this.encoder.k;
    this.headerTemplate = {
      sessionId,
      k: this.k,
      blockLen: preset.blockLen,
      totalLen: this.totalLen,
      payloadFnv: this.payloadFnv,
    };
  }

  frameText(seq: number): string {
    return base44Encode(packFrame({ ...this.headerTemplate, seq }, this.encoder.encode(seq)));
  }

  next(): string {
    const text = this.frameText(this.seq);
    this.seq = (this.seq + 1) >>> 0;
    return text;
  }
}
