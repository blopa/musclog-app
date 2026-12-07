export function prefersCnfFirst(regionCode: string | null | undefined): boolean {
  return regionCode?.toUpperCase() === 'CA';
}
