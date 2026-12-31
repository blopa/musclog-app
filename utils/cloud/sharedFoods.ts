export const SHARED_FOOD_PROVIDERS = ['openfood', 'usda', 'cnf', 'musclog', 'foundation'] as const;

const SHARED_ID = new RegExp(`^(?:${SHARED_FOOD_PROVIDERS.join('|')}):[A-Za-z0-9._-]{1,64}$`);

export function sharedFoodId(
  source: string | null | undefined,
  externalId: string | null | undefined
): string | null {
  if (!source || !externalId) {
    return null;
  }

  const id = externalId.startsWith(`${source}:`) ? externalId : `${source}:${externalId}`;
  return SHARED_ID.test(id) ? id : null;
}

export const isSharedFoodId = (id: string): boolean => SHARED_ID.test(id);
