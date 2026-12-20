const MEAL_PREP_GROUP_PREFIX = 'meal-prep:';

export function mealPrepGroupId(operationId: string): string {
  return `${MEAL_PREP_GROUP_PREFIX}${operationId}`;
}

export function mealPrepOperationId(groupId: string | null | undefined): string | undefined {
  if (
    groupId?.startsWith(MEAL_PREP_GROUP_PREFIX) &&
    groupId.length > MEAL_PREP_GROUP_PREFIX.length
  ) {
    return groupId.slice(MEAL_PREP_GROUP_PREFIX.length);
  }

  return undefined;
}

export function isMealPrepGroupId(groupId: string | null | undefined): boolean {
  return mealPrepOperationId(groupId) !== undefined;
}
