export function createPhaseTimer(tag: string, now: () => number = Date.now) {
  const startedAt = now();
  let last = startedAt;
  const phases: { phase: string; ms: number }[] = [];

  return {
    mark(phase: string): number {
      const at = now();
      const ms = at - last;
      last = at;
      phases.push({ phase, ms });
      return ms;
    },
    phases: () => [...phases],
    log(outcome: string): string {
      const line = `[${tag}] ${phases.map(({ phase, ms }) => `${phase}=${ms}ms`).join(' ')} total=${now() - startedAt}ms outcome=${outcome}`;
      console.log(line);
      return line;
    },
  };
}
