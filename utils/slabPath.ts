export type SlabPoint = { x: number; y: number };

export type SlabSpec = {
  width: number;
  height: number;
  chamfer: number;
  slant: number;
  jitter: number;
  seed: string | number;
  inset?: number;
};

export type Slab = { path: string; points: SlabPoint[] };

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const MAX_SLANT_SHARE = 0.25;
const MAX_CUT_SHARE = 1 / 3;
const BIG_CUT_FLOOR = 0.65;
const SMALL_CUT_CEILING = 0.3;
const MIN_CUT = 0.01;
const DECIMALS = 10;

function hashSeed(seed: string | number): number {
  const text = String(seed);
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME);
  }

  return hash >>> 0;
}

function randomFrom(seed: string | number): () => number {
  let state = hashSeed(seed);

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function towards(from: SlabPoint, to: SlabPoint, distance: number): SlabPoint {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return from;
  }

  return { x: from.x + (dx / length) * distance, y: from.y + (dy / length) * distance };
}

function rounded(value: number): number {
  return Math.round(value * DECIMALS) / DECIMALS;
}

/**
 * The outline of a "slab": a parallelogram leaning to the right with two diagonal corners snipped
 * hard and the others barely, each vertex pulled a little towards the middle so no two edges are
 * quite parallel. Pure and deterministic: the same spec always draws the same shape, so a card keeps
 * its look between renders and platforms. Every point stays `inset` away from the box, which is
 * where half the stroke width goes.
 */
export function buildSlab(spec: SlabSpec): Slab {
  const inset = spec.inset ?? 0;
  const left = inset;
  const right = spec.width - inset;
  const top = inset;
  const bottom = spec.height - inset;
  const innerWidth = right - left;
  const innerHeight = bottom - top;
  if (innerWidth <= 0 || innerHeight <= 0) {
    return { path: '', points: [] };
  }

  const random = randomFrom(spec.seed);
  const lean = Math.min(Math.max(spec.slant, 0), innerWidth * MAX_SLANT_SHARE);
  const corners: SlabPoint[] = [
    { x: left + lean, y: top },
    { x: right, y: top },
    { x: right - lean, y: bottom },
    { x: left, y: bottom },
  ];
  const bigDiagonal = random() < 0.5 ? 0 : 1;
  const largestCut = Math.min(innerWidth, innerHeight) * MAX_CUT_SHARE;
  const vertices: SlabPoint[] = [];

  corners.forEach((corner, index) => {
    const draw = random();
    const share =
      index % 2 === bigDiagonal
        ? BIG_CUT_FLOOR + (1 - BIG_CUT_FLOOR) * draw
        : SMALL_CUT_CEILING * draw;
    const cut = Math.min(Math.max(spec.chamfer, 0) * share, largestCut);
    if (cut < MIN_CUT) {
      vertices.push(corner);

      return;
    }

    const previous = corners[(index + corners.length - 1) % corners.length];
    const next = corners[(index + 1) % corners.length];
    vertices.push(towards(corner, previous, cut), towards(corner, next, cut));
  });

  const middle: SlabPoint = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const points = vertices.map((vertex) => {
    const pulled = towards(vertex, middle, random() * Math.max(spec.jitter, 0));

    return { x: rounded(pulled.x), y: rounded(pulled.y) };
  });
  const path = `${points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ')} Z`;

  return { path, points };
}
