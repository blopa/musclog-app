import { buildSlab, type SlabPoint, type SlabSpec } from 'platework/src/theme/slabPath';

const SEEDS = Array.from({ length: 40 }, (_, index) => `seed-${index}`);

const base: SlabSpec = {
  width: 100,
  height: 100,
  chamfer: 12,
  slant: 0,
  jitter: 0,
  seed: 'card',
};

function cutsOf(points: SlabPoint[], size: number) {
  const top = points.filter((point) => point.y === 0).map((point) => point.x);
  const bottom = points.filter((point) => point.y === size).map((point) => point.x);

  return {
    topLeft: Math.min(...top),
    topRight: size - Math.max(...top),
    bottomRight: size - Math.max(...bottom),
    bottomLeft: Math.min(...bottom),
  };
}

describe('buildSlab', () => {
  it('draws a plain rectangle when nothing is asked of it', () => {
    const slab = buildSlab({ ...base, width: 100, height: 40, chamfer: 0 });

    expect(slab.points).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 40 },
      { x: 0, y: 40 },
    ]);
    expect(slab.path).toBe('M 0 0 L 100 0 L 100 40 L 0 40 Z');
  });

  it('draws the same shape for the same spec and different shapes for different seeds', () => {
    const spec = { ...base, slant: 8, jitter: 3 };
    const paths = SEEDS.map((seed) => buildSlab({ ...spec, seed }).path);

    expect(buildSlab(spec).path).toBe(buildSlab({ ...spec }).path);
    expect(new Set(paths).size).toBeGreaterThan(SEEDS.length / 2);
  });

  it('keeps every point inside the box, a stroke inset away from its edges', () => {
    for (const seed of SEEDS) {
      const { points } = buildSlab({
        width: 300,
        height: 100,
        chamfer: 12,
        slant: 8,
        jitter: 3,
        seed,
        inset: 2,
      });

      for (const point of points) {
        expect(point.x).toBeGreaterThanOrEqual(2);
        expect(point.x).toBeLessThanOrEqual(298);
        expect(point.y).toBeGreaterThanOrEqual(2);
        expect(point.y).toBeLessThanOrEqual(98);
      }
    }
  });

  it('snips one diagonal hard and the other barely', () => {
    for (const seed of SEEDS) {
      const cuts = cutsOf(buildSlab({ ...base, seed }).points, 100);
      const first = Math.min(cuts.topLeft, cuts.bottomRight);
      const second = Math.min(cuts.topRight, cuts.bottomLeft);
      const hard =
        first > second ? [cuts.topLeft, cuts.bottomRight] : [cuts.topRight, cuts.bottomLeft];
      const soft =
        first > second ? [cuts.topRight, cuts.bottomLeft] : [cuts.topLeft, cuts.bottomRight];

      hard.forEach((cut) => expect(cut).toBeGreaterThanOrEqual(7.8 - 0.1));
      soft.forEach((cut) => expect(cut).toBeLessThanOrEqual(3.6 + 0.1));
    }
  });

  it('leans the top edge to the right by the slant', () => {
    const slab = buildSlab({ ...base, width: 100, height: 40, chamfer: 0, slant: 8 });

    expect(slab.points).toEqual([
      { x: 8, y: 0 },
      { x: 100, y: 0 },
      { x: 92, y: 40 },
      { x: 0, y: 40 },
    ]);
  });

  it('never cuts more than a third of the shorter side', () => {
    for (const seed of SEEDS) {
      const { points } = buildSlab({ ...base, width: 60, height: 30, chamfer: 100, seed });
      const left = points.filter((point) => point.x === 0);

      expect(left.length).toBeGreaterThan(0);
      for (const point of points) {
        expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
      }
      for (const point of left) {
        expect(Math.min(point.y, 30 - point.y)).toBeLessThanOrEqual(10 + 0.1);
      }
    }
  });

  it('draws nothing when the inset leaves no room', () => {
    expect(buildSlab({ ...base, width: 10, height: 10, inset: 6 })).toEqual({
      path: '',
      points: [],
    });
  });
});
