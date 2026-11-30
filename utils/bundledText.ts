export interface BundledText {
  name: string;
  description?: string;
}

export type StoredBundledText = BundledText & { createdAt?: number; updatedAt?: number };

export function isUntouched(row: { createdAt?: number; updatedAt?: number }): boolean {
  return row.createdAt !== undefined && row.createdAt === row.updatedAt;
}

export function swapBundledText(
  stored: StoredBundledText,
  target: BundledText,
  copies: readonly (BundledText | undefined)[]
): BundledText {
  const untouched = isUntouched(stored);
  const swap = (field: keyof BundledText) =>
    untouched || copies.some((copy) => copy !== undefined && copy[field] === stored[field]);

  return {
    name: swap('name') ? target.name : stored.name,
    description: swap('description') ? target.description : stored.description,
  };
}
