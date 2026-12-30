import { prompts } from '@/utils/promptText';

export function promptUnit(unit: string): string {
  const { units } = prompts;
  const labels = new Map([
    ['kg', units.kg],
    ['lbs', units.lbs],
    ['cm', units.cm],
    ['in', units.in],
    ['kcal', units.kcal],
    ['g', units.g],
    ['min', units.min],
  ]);

  return labels.get(unit) ?? unit;
}
