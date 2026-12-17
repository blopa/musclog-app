export function normalizeFoodName(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function aliasLabel(alias: string, displayName?: string | null): string {
  const written = displayName?.trim();
  if (written) {
    return written;
  }

  return alias.charAt(0).toLocaleUpperCase() + alias.slice(1);
}

export function alignEstimates<T extends { name: string }>(
  targets: readonly { name: string }[],
  estimates: readonly T[]
): (T | undefined)[] {
  const taken = new Set<number>();
  const answers = targets.map((target) => {
    const key = normalizeFoodName(target.name);
    const index = estimates.findIndex(
      (estimate, position) => !taken.has(position) && normalizeFoodName(estimate.name) === key
    );

    if (index < 0) {
      return undefined;
    }

    taken.add(index);

    return estimates[index];
  });

  const unanswered = answers.flatMap((answer, position) => (answer ? [] : [position]));
  const spare = estimates.flatMap((_, position) => (taken.has(position) ? [] : [position]));
  if (unanswered.length > 0 && unanswered.length === spare.length) {
    unanswered.forEach((target, position) => {
      answers[target] = estimates[spare[position]];
    });
  }

  return answers;
}
