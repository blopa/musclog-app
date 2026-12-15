import { useEffect, useState } from 'react';

import type { ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { inBackground } from '@/utils/inBackground';

const NO_ENTRIES: ResolvedLogEntry[] = [];

type Settled = { source: NutritionLog[]; entries: ResolvedLogEntry[] };

export async function resolveDiaryLogEntries(logs: NutritionLog[]): Promise<ResolvedLogEntry[]> {
  return Promise.all(
    logs.map(async (log) => {
      let food: Food | null = null;
      try {
        food = await log.food;
      } catch {}

      const [nutrients, gramWeight, displayName] = await Promise.all([
        log.getNutrients(),
        log.getGramWeight(),
        log.getDisplayName(),
      ]);

      return { log, food, nutrients, gramWeight, displayName };
    })
  );
}

export function useResolvedDiaryLogs(logs: NutritionLog[]) {
  const [settled, setSettled] = useState<Settled | null>(null);

  useEffect(() => {
    let cancelled = false;
    const settle = (entries: ResolvedLogEntry[]) => {
      if (!cancelled) {
        setSettled({ source: logs, entries });
      }
    };

    inBackground(
      resolveDiaryLogEntries(logs).then(settle, () => settle(NO_ENTRIES)),
      'FoodScreen.resolve'
    );

    return () => {
      cancelled = true;
    };
  }, [logs]);

  const current = settled !== null && settled.source === logs ? settled : null;

  return {
    resolvedLogs: current?.entries ?? NO_ENTRIES,
    isResolving: current === null,
  };
}
