import type { TFunction } from 'i18next';

import { type Damage, LOST_KINDS, type LostKind } from '@/utils/rows/damage';

const LOST_LABEL_KEYS: Readonly<Record<LostKind, string>> = {
  workouts: 'settings.advancedSettings.damagedBackup.lost.workouts',
  templates: 'settings.advancedSettings.damagedBackup.lost.templates',
  plans: 'settings.advancedSettings.damagedBackup.lost.plans',
  meals: 'settings.advancedSettings.damagedBackup.lost.meals',
  diary: 'settings.advancedSettings.damagedBackup.lost.diary',
  measurements: 'settings.advancedSettings.damagedBackup.lost.measurements',
  other: 'settings.advancedSettings.damagedBackup.lost.other',
};

export interface DamageLine {
  label: string;
  count: string;
}

export interface DamageCopy {
  title: string;
  message: string;
  lost: DamageLine[];
  repaired: DamageLine | null;
}

export function damageCopy(
  { lost, repaired }: Damage,
  t: TFunction,
  formatInteger: (value: number) => string
): DamageCopy {
  return {
    title: t('settings.advancedSettings.damagedBackup.title'),
    message: t('settings.advancedSettings.damagedBackup.message'),
    lost: LOST_KINDS.flatMap((kind) => {
      const count = lost[kind];
      return count ? [{ label: t(LOST_LABEL_KEYS[kind]), count: formatInteger(count) }] : [];
    }),
    repaired:
      repaired > 0
        ? {
            label: t('settings.advancedSettings.damagedBackup.repaired'),
            count: formatInteger(repaired),
          }
        : null,
  };
}

export function damageText(copy: DamageCopy, t: TFunction): string {
  const lines = (entries: DamageLine[]) => entries.map(({ label, count }) => `${label}: ${count}`);
  const lost = copy.lost.length
    ? [t('settings.advancedSettings.damagedBackup.missing'), ...lines(copy.lost)]
    : [];

  return [
    copy.title,
    copy.message,
    lost.join('\n'),
    copy.repaired ? lines([copy.repaired]).join() : '',
    t('settings.advancedSettings.damagedBackup.question'),
  ]
    .filter(Boolean)
    .join('\n\n');
}
