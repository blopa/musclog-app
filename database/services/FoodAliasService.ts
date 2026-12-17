import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type FoodAlias from '@/database/models/FoodAlias';
import type Meal from '@/database/models/Meal';
import { fetchByIds } from '@/database/queryByIds';
import { FoodService } from '@/database/services/FoodService';
import { aliasLabel, normalizeFoodName } from '@/utils/foodName';
import { nutritionRules } from '@/utils/rules/nutrition';

export type AliasTarget = { foodId: string; mealId?: never } | { mealId: string; foodId?: never };

export type FoodAliasPick = { name: string } & AliasTarget;

export type RememberedPick = { kind: 'food' | 'meal'; id: string };

export type AliasEntry = { id: string; key: string; name: string };

export type AliasIgnoredReason = 'archivedMeal' | 'perServing';

export type AliasList = { entries: AliasEntry[]; ignoredReason: AliasIgnoredReason | null };

export type AliasOwner = { kind: 'food' | 'meal'; name: string };

export type AddAliasResult =
  | { ok: true; entry: AliasEntry }
  | { ok: false; reason: 'empty' | 'tooLong' | 'duplicate' | 'limit' | 'notFound' }
  | { ok: false; reason: 'taken'; current: AliasOwner };

function fetchLiveAliases(keys: readonly string[]): Promise<FoodAlias[]> {
  return fetchByIds<FoodAlias>('food_aliases', 'alias', keys, Q.where('deleted_at', Q.eq(null)));
}

function fetchTargetAliases(target: AliasTarget): Promise<FoodAlias[]> {
  const [column, id] =
    target.mealId === undefined
      ? (['food_id', target.foodId] as const)
      : (['meal_id', target.mealId] as const);

  return database
    .get<FoodAlias>('food_aliases')
    .query(Q.where(column, id), Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.asc))
    .fetch();
}

async function nextCreatedAt(): Promise<number> {
  const [latest] = await database
    .get<FoodAlias>('food_aliases')
    .query(Q.sortBy('created_at', Q.desc), Q.take(1))
    .fetch();

  return Math.max(Date.now(), (latest?.createdAt ?? 0) + 1);
}

async function findLiveMeal(id: string): Promise<Meal | null> {
  try {
    const meal = await database.get<Meal>('meals').find(id);

    return meal.deletedAt ? null : meal;
  } catch {
    return null;
  }
}

type LiveTarget = { kind: 'meal'; meal: Meal } | { kind: 'food'; food: Food };

async function resolveTarget(target: AliasTarget): Promise<LiveTarget | null> {
  if (target.mealId !== undefined) {
    const meal = await findLiveMeal(target.mealId);

    return meal ? { kind: 'meal', meal } : null;
  }

  const food = await FoodService.getFoodById(target.foodId);

  return food ? { kind: 'food', food } : null;
}

function prepareAlias(
  key: string,
  pick: FoodAliasPick,
  existing: FoodAlias | undefined,
  now: number,
  createdAt = now
): FoodAlias {
  const point = (record: FoodAlias) => {
    record.foodId = pick.foodId ?? '';
    record.mealId = pick.mealId;
    record.displayName = writtenName(pick.name);
    record.updatedAt = now;
  };

  if (existing) {
    return existing.prepareUpdate(point);
  }

  return database.get<FoodAlias>('food_aliases').prepareCreate((record) => {
    record.alias = key;
    record.createdAt = createdAt;
    point(record);
  });
}

function toEntry(row: FoodAlias): AliasEntry {
  return { id: row.id, key: row.alias, name: aliasLabel(row.alias, row.displayName) };
}

function pointsAt(row: FoodAlias, target: AliasTarget): boolean {
  return target.mealId === undefined
    ? !row.mealId && row.foodId === target.foodId
    : row.mealId === target.mealId;
}

async function ignoredReasonFor(target: AliasTarget): Promise<AliasIgnoredReason | null> {
  const live = await resolveTarget(target);

  if (!live) {
    return null;
  }

  if (live.kind === 'meal') {
    return live.meal.isArchived ? 'archivedMeal' : null;
  }

  return live.food.canScaleByGrams ? null : 'perServing';
}

async function ownerOf(row: FoodAlias): Promise<AliasOwner> {
  if (row.mealId) {
    const meal = await findLiveMeal(row.mealId);

    return { kind: 'meal', name: meal?.name ?? aliasLabel(row.alias, row.displayName) };
  }

  const food = await FoodService.getFoodById(row.foodId);

  return { kind: 'food', name: food?.name ?? aliasLabel(row.alias, row.displayName) };
}

function writtenName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export class FoodAliasService {
  static async findPicks(names: readonly string[]): Promise<Map<string, RememberedPick>> {
    const aliases = await fetchLiveAliases(names.map(normalizeFoodName).filter(Boolean));
    const foods = await FoodService.getLiveFoodsByIds(
      aliases.flatMap(({ foodId, mealId }) => (mealId ? [] : [foodId]))
    );
    const meals = await fetchByIds<Meal>(
      'meals',
      'id',
      aliases.flatMap(({ mealId }) => mealId ?? []),
      Q.where('deleted_at', Q.eq(null))
    );
    const usableMeals = new Set(meals.filter((meal) => !meal.isArchived).map((meal) => meal.id));

    return new Map(
      aliases.flatMap(({ alias, foodId, mealId }): [string, RememberedPick][] => {
        if (mealId) {
          return usableMeals.has(mealId) ? [[alias, { kind: 'meal', id: mealId }]] : [];
        }

        return foods.get(foodId)?.canScaleByGrams ? [[alias, { kind: 'food', id: foodId }]] : [];
      })
    );
  }

  static async findFoodIds(names: readonly string[]): Promise<Map<string, string>> {
    const picks = await this.findPicks(names);

    return new Map(
      [...picks].flatMap(([alias, { kind, id }]) => (kind === 'food' ? [[alias, id] as const] : []))
    );
  }

  static async remember(picks: readonly FoodAliasPick[]): Promise<void> {
    const pickByKey = new Map(
      picks.map((pick) => [normalizeFoodName(pick.name), pick] as const).filter(([key]) => key)
    );

    if (pickByKey.size === 0) {
      return;
    }

    await database.write(async () => {
      const live = await fetchLiveAliases([...pickByKey.keys()]);
      const now = Date.now();
      let createdAt = await nextCreatedAt();
      const writes = [...pickByKey].map(([key, pick]) => {
        const existing = live.find((row) => row.alias === key);
        const write = prepareAlias(key, pick, existing, now, createdAt);
        if (!existing) {
          createdAt += 1;
        }

        return write;
      });

      await database.batch(...writes);
    });
  }

  static async listFor(target: AliasTarget): Promise<AliasList> {
    const [rows, ignoredReason] = await Promise.all([
      fetchTargetAliases(target),
      ignoredReasonFor(target),
    ]);

    return { entries: rows.map(toEntry), ignoredReason };
  }

  static async add(
    target: AliasTarget,
    rawName: string,
    options: { replace?: boolean } = {}
  ): Promise<AddAliasResult> {
    const name = writtenName(rawName);
    const key = normalizeFoodName(name);
    if (!key) {
      return { ok: false, reason: 'empty' };
    }

    const { maxPerTarget, maxNameLength } = nutritionRules.foodAliases;
    if (name.length > maxNameLength) {
      return { ok: false, reason: 'tooLong' };
    }

    return database.write(async (): Promise<AddAliasResult> => {
      if (!(await resolveTarget(target))) {
        return { ok: false, reason: 'notFound' };
      }

      const holders = await fetchLiveAliases([key]);
      if (holders.some((row) => pointsAt(row, target))) {
        return { ok: false, reason: 'duplicate' };
      }

      if ((await fetchTargetAliases(target)).length >= maxPerTarget) {
        return { ok: false, reason: 'limit' };
      }

      const [taken] = holders;
      if (taken && !options.replace) {
        return { ok: false, reason: 'taken', current: await ownerOf(taken) };
      }

      const now = Date.now();
      const row = prepareAlias(key, { ...target, name }, taken, now, await nextCreatedAt());

      await database.batch(row);

      return { ok: true, entry: toEntry(row) };
    });
  }

  static async remove(aliasId: string): Promise<void> {
    await database.write(async (writer) => {
      let row: FoodAlias;
      try {
        row = await database.get<FoodAlias>('food_aliases').find(aliasId);
      } catch {
        return;
      }

      if (row.deletedAt) {
        return;
      }

      await writer.callWriter(() => row.markAsDeleted());
    });
  }
}
