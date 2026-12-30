import i18n, { AVAILABLE_LANGUAGES } from '@/lang/lang';
import { lazyValue } from '@/utils/lazyValue';

const MIN = '__min__';
const MAX = '__max__';

const rangeNotePatterns = lazyValue(() =>
  AVAILABLE_LANGUAGES.map((language) => {
    const written = i18n.getFixedT(language)('workouts.repRangeNote', { min: MIN, max: MAX });
    const pattern = written
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(MIN, '(\\d+)')
      .replace(MAX, '(\\d+)');

    return new RegExp(`^${pattern}(?: • ([\\s\\S]*))?$`);
  })
);

function matchRangeNote(note: string): RegExpExecArray | null {
  if (!note.includes('–')) {
    return null;
  }

  for (const pattern of rangeNotePatterns.get()) {
    const match = pattern.exec(note);

    if (match) {
      return match;
    }
  }

  return null;
}

export function joinRepRangeNote(
  reps: number,
  minReps: number | undefined,
  note: string | undefined
): string | undefined {
  const range =
    typeof minReps === 'number' && minReps !== reps
      ? i18n.t('workouts.repRangeNote', { min: minReps, max: reps })
      : undefined;

  return [range, note].filter(Boolean).join(' • ') || undefined;
}

export function splitRepRangeNote(
  reps: number,
  note: string | undefined
): { minReps?: number; note?: string } {
  const match = note ? matchRangeNote(note) : null;

  if (!match || Number(match[2]) !== reps || Number(match[1]) >= reps) {
    return { note };
  }

  return { minReps: Number(match[1]), note: match[3] };
}
