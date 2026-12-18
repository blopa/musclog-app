import { type LucideIcon, MoreHorizontal, MoreVertical } from 'lucide-react-native';
import type { ComponentProps } from 'react';

import { PlatedKey } from '@/components/skin/PlatedKey';

type PlatedOverflowMenuKeyProps = Omit<
  ComponentProps<typeof PlatedKey>,
  'children' | 'face' | 'radius' | 'tone'
> & {
  icon?: LucideIcon;
};

export function isOverflowMenuIcon(icon: LucideIcon): boolean {
  return icon != null && (icon === MoreVertical || icon === MoreHorizontal);
}

/** One neutral face; the caller retains its context-specific layout and touch target. */
export function PlatedOverflowMenuKey({
  icon: Icon = MoreVertical,
  ...props
}: PlatedOverflowMenuKeyProps) {
  return (
    <PlatedKey {...props} face={24} radius={4} tone="dark">
      {(ink) => <Icon size={16} color={ink} />}
    </PlatedKey>
  );
}
