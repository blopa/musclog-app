const RANGE_NOTE = /^Target (\d+)–(\d+) reps(?: • ([\s\S]*))?$/;

export function joinRepRangeNote(
  reps: number,
  minReps: number | undefined,
  note: string | undefined
): string | undefined {
  const range =
    typeof minReps === 'number' && minReps !== reps ? `Target ${minReps}–${reps} reps` : undefined;

  return [range, note].filter(Boolean).join(' • ') || undefined;
}

export function splitRepRangeNote(
  reps: number,
  note: string | undefined
): { minReps?: number; note?: string } {
  const match = note ? RANGE_NOTE.exec(note) : null;

  if (!match || Number(match[2]) !== reps || Number(match[1]) >= reps) {
    return { note };
  }

  return { minReps: Number(match[1]), note: match[3] };
}
