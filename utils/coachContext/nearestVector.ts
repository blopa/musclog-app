export type VectorIndex = {
  dim: number;
  ids: readonly string[];
  data: Float32Array;
};

export type Neighbour = {
  id: string;
  score: number;
};

function unit(vector: ArrayLike<number>): Float32Array {
  const out = Float32Array.from(vector as ArrayLike<number> & Iterable<number>);
  let sum = 0;
  for (const value of out) {
    sum += value * value;
  }

  const length = Math.sqrt(sum);
  if (length === 0) {
    return out;
  }

  return out.map((value) => value / length);
}

export function nearestNeighbours(
  query: ArrayLike<number>,
  index: VectorIndex,
  k: number
): Neighbour[] {
  if (query.length !== index.dim) {
    return [];
  }

  const normalized = unit(query);
  const best = new Map<string, number>();
  for (let row = 0; row < index.ids.length; row += 1) {
    const offset = row * index.dim;
    let score = 0;
    for (let column = 0; column < index.dim; column += 1) {
      score += normalized[column] * index.data[offset + column];
    }

    const id = index.ids[row];
    if (score > (best.get(id) ?? -Infinity)) {
      best.set(id, score);
    }
  }

  return [...best.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

export function confidentNeighbour(
  neighbours: readonly Neighbour[],
  { minScore, minMargin }: { minScore: number; minMargin: number }
): Neighbour | null {
  const [first, second] = neighbours;
  if (!first || first.score < minScore) {
    return null;
  }

  return !second || first.score - second.score >= minMargin ? first : null;
}
