import type { EnergyBalance, EnergyDirection } from '@/utils/energyBalance';

export type StatTone = 'neutral' | 'good' | 'caution';

export type DailyStatCell = {
  key: 'steps' | 'burned' | 'eaten' | 'balance';
  labelKey: `home.dailyStats.${string}`;
  value: number;
  tone: StatTone;
  showsUnit: boolean;
};

const DIRECTION_LABEL_KEY: Record<EnergyDirection, DailyStatCell['labelKey']> = {
  deficit: 'home.dailyStats.deficit',
  surplus: 'home.dailyStats.surplus',
  even: 'home.dailyStats.even',
};

const DIRECTION_TONE: Record<EnergyDirection, StatTone> = {
  deficit: 'good',
  surplus: 'caution',
  even: 'neutral',
};

export function buildDailyStatCells({
  steps,
  energyBalance,
  includeEaten = true,
}: {
  steps: null | number;
  energyBalance: EnergyBalance | null;
  includeEaten?: boolean;
}): DailyStatCell[] {
  const cells: DailyStatCell[] = [];

  if (steps !== null) {
    cells.push({
      key: 'steps',
      labelKey: 'home.dailyStats.steps',
      value: steps,
      tone: 'neutral',
      showsUnit: false,
    });
  }

  if (energyBalance) {
    cells.push(
      {
        key: 'burned',
        labelKey: 'home.dailyStats.burned',
        value: energyBalance.burned,
        tone: 'neutral',
        showsUnit: true,
      },
      ...(includeEaten
        ? [
            {
              key: 'eaten' as const,
              labelKey: 'home.dailyStats.eaten' as const,
              value: energyBalance.eaten,
              tone: 'neutral' as const,
              showsUnit: true,
            },
          ]
        : []),
      {
        key: 'balance',
        labelKey: DIRECTION_LABEL_KEY[energyBalance.direction],
        value: energyBalance.balance,
        tone: DIRECTION_TONE[energyBalance.direction],
        showsUnit: true,
      }
    );
  }

  return cells;
}
