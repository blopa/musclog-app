import { Buffer } from 'buffer';

import fixture from './fixtures/qnBroadcastFrames.json';
import { decodeQnBroadcast } from '../qnBroadcast';

type FixtureFrame = {
  atMs: number;
  dataHex: string;
  weightKg: number;
  status: number;
  address: string;
};

const fixtureLists: FixtureFrame[][] = [
  fixture.idleAndRamp,
  fixture.lockSequence,
  fixture.shortPress,
];

const toBytes = (hex: string): Uint8Array => Uint8Array.from(Buffer.from(hex, 'hex'));

const handBuiltFrame = (status: number): Uint8Array => {
  const bytes = new Uint8Array(24);
  bytes[0] = 0xaa;
  bytes[1] = 0xbb;
  bytes[15] = status;
  bytes[17] = 0x0c;
  bytes[18] = 0x03;
  return bytes;
};

describe('decodeQnBroadcast', () => {
  it.each(
    fixtureLists.flatMap((list, listIndex) =>
      list.map((frame, frameIndex) => [listIndex, frameIndex, frame] as const)
    )
  )('decodes frame %i of list %i against the captured values', (_listIndex, _frameIndex, frame) => {
    const decoded = decodeQnBroadcast(toBytes(frame.dataHex));

    expect(decoded).not.toBeNull();
    expect(decoded?.address).toBe(frame.address);
    expect(decoded?.weightKg).toBe(frame.weightKg);
    expect(decoded?.status).toBe(frame.status);
    expect(decoded?.stable).toBe(frame.status === 3);
  });

  it('returns null for a buffer shorter than 19 bytes', () => {
    const bytes = toBytes(fixture.lockSequence[0].dataHex).subarray(0, 18);

    expect(decodeQnBroadcast(bytes)).toBeNull();
  });

  it('returns null when the header is not aa bb', () => {
    const bytes = toBytes(fixture.lockSequence[0].dataHex);
    bytes[1] = 0xcc;

    expect(decodeQnBroadcast(bytes)).toBeNull();
  });

  it('treats status bit 0x20 alone as stable', () => {
    expect(decodeQnBroadcast(handBuiltFrame(0x20))?.stable).toBe(true);
  });

  it('treats status 0x02 as not stable', () => {
    expect(decodeQnBroadcast(handBuiltFrame(0x02))?.stable).toBe(false);
  });

  it('treats status 0x23 (both bits) as stable', () => {
    expect(decodeQnBroadcast(handBuiltFrame(0x23))?.stable).toBe(true);
  });
});
