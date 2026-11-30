import { createListeners } from '@/utils/createListeners';
import type { OpenLink, OpenLinkKind } from '@/utils/openLink';

let pending: OpenLink | null = null;
const { subscribe: subscribePending, notify: notifyPending } = createListeners();

export function setPendingOpenLink(link: OpenLink | null) {
  pending = link;
  notifyPending();
}

export const subscribePendingOpenLink = subscribePending;

export function takePendingOpenLink(kind: OpenLinkKind): OpenLink | null {
  if (!pending || pending.kind !== kind) {
    return null;
  }

  const link = pending;
  pending = null;
  return link;
}
