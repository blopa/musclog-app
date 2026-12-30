export function promptLabel(labels: Record<string, string>, value: string): string {
  return labels[value] ?? value;
}
