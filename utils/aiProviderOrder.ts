import { AI_PROVIDER_KINDS, type AiProviderKind } from '@/constants/ai';

const SEPARATOR = ',';

const isProviderKind = (value: string): value is AiProviderKind =>
  (AI_PROVIDER_KINDS as readonly string[]).includes(value);

export function parseAiProviderOrder(raw: string): readonly AiProviderKind[] {
  const chosen: AiProviderKind[] = [];
  for (const part of raw.split(SEPARATOR)) {
    const kind = part.trim();
    if (isProviderKind(kind) && !chosen.includes(kind)) {
      chosen.push(kind);
    }
  }

  return [...chosen, ...AI_PROVIDER_KINDS.filter((kind) => !chosen.includes(kind))];
}

export function serializeAiProviderOrder(order: readonly AiProviderKind[]): string {
  return parseAiProviderOrder(order.join(SEPARATOR)).join(SEPARATOR);
}

export function isDefaultAiProviderOrder(order: readonly AiProviderKind[]): boolean {
  return order.every((kind, index) => kind === AI_PROVIDER_KINDS[index]);
}

export function moveAiProvider(
  order: readonly AiProviderKind[],
  kind: AiProviderKind,
  direction: -1 | 1,
  visible: readonly AiProviderKind[]
): readonly AiProviderKind[] {
  const neighbour = visible[visible.indexOf(kind) + direction];
  if (visible.indexOf(kind) < 0 || !neighbour) {
    return order;
  }

  const next = order.filter((candidate) => candidate !== kind);
  next.splice(next.indexOf(neighbour) + (direction === 1 ? 1 : 0), 0, kind);

  return next;
}

export function usableProvidersInOrder(
  order: readonly AiProviderKind[],
  usable: Readonly<Record<AiProviderKind, boolean>>
): readonly AiProviderKind[] {
  return order.filter((kind) => usable[kind]);
}
