import { Buffer } from 'buffer';

import { nearestNeighbours } from '@/utils/coachContext/nearestVector';
import { parseVectorIndex, VECTOR_FILE_FORMAT } from '@/utils/coachContext/vectorIndexFile';

const SHA = 'a'.repeat(64);

function fileOf(rows: number[][], ids: string[], overrides: Record<string, unknown> = {}) {
  const bytes = Int8Array.from(rows.flat().map((value) => Math.round(value * 127)));

  return {
    format: VECTOR_FILE_FORMAT,
    version: 1,
    encoderSha256: SHA,
    dim: rows[0].length,
    ids,
    data: Buffer.from(bytes.buffer).toString('base64'),
    ...overrides,
  };
}

describe('parseVectorIndex', () => {
  it('decodes signed bytes back into rows that rank like the originals', () => {
    const index = parseVectorIndex(
      fileOf(
        [
          [1, 0],
          [0, -1],
        ],
        ['up', 'down']
      ),
      SHA
    );

    expect(index?.dim).toBe(2);
    expect(Array.from(index!.data)).toEqual([1, 0, 0, -1]);
    expect(nearestNeighbours([0, -2], index!, 1)[0].id).toBe('down');
  });

  it('refuses a file trained for another encoder, another format or a wrong size', () => {
    const good = fileOf([[1, 0]], ['a']);

    expect(parseVectorIndex(good, 'b'.repeat(64))).toBeNull();
    expect(parseVectorIndex({ ...good, format: 'other' }, SHA)).toBeNull();
    expect(parseVectorIndex({ ...good, version: 2 }, SHA)).toBeNull();
    expect(parseVectorIndex({ ...good, ids: ['a', 'b'] }, SHA)).toBeNull();
    expect(parseVectorIndex(null, SHA)).toBeNull();
    expect(parseVectorIndex('nope', SHA)).toBeNull();
  });
});
