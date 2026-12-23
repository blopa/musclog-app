const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const DEFAULT_VARIANT_COUNT = 3;

export function macroIconVariant(id: string, count: number = DEFAULT_VARIANT_COUNT): number {
  if (!Number.isFinite(count) || count <= 1) {
    return 0;
  }

  let hash = FNV_OFFSET_BASIS;

  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME);
  }

  return (hash >>> 0) % count;
}
