import { LucideIcon } from 'lucide-react-native';
import { ComponentType } from 'react';

import { Theme } from '@/theme';

export type GroupPosition = 'none' | 'first' | 'middle' | 'last' | 'only';

export type SelectorOption<T extends string | number> = {
  id: T;
  label: string;
  description: string;
  trailingHighlight?: string;
  hasNotes?: boolean;
  icon: LucideIcon | ComponentType<{ size: number; color: string }>;
  iconBgColor: string;
  iconColor: string;
  groupId?: string;
};

export function normalizeGroups<T extends string | number>(
  options: SelectorOption<T>[]
): SelectorOption<T>[] {
  const result: SelectorOption<T>[] = [];
  const processedGroupIds = new Set<string>();

  for (const option of options) {
    if (!option.groupId) {
      result.push(option);
      continue;
    }

    if (processedGroupIds.has(option.groupId)) {
      continue;
    }

    processedGroupIds.add(option.groupId);
    const groupMembers = options.filter((o) => o.groupId === option.groupId);
    result.push(...groupMembers);
  }

  return result;
}

export function getGroupPosition<T extends string | number>(
  options: SelectorOption<T>[],
  index: number
): GroupPosition {
  const item = options[index];
  if (!item?.groupId) {
    return 'none';
  }

  const prevItem = index > 0 ? options[index - 1] : null;
  const nextItem = index < options.length - 1 ? options[index + 1] : null;

  const hasPrevInGroup = prevItem?.groupId === item.groupId;
  const hasNextInGroup = nextItem?.groupId === item.groupId;

  if (!hasPrevInGroup && !hasNextInGroup) {
    return 'only';
  }

  if (!hasPrevInGroup && hasNextInGroup) {
    return 'first';
  }

  if (hasPrevInGroup && !hasNextInGroup) {
    return 'last';
  }

  return 'middle';
}

const getGroupColors = (theme: Theme) => {
  return [
    theme.colors.accent.primary,
    theme.colors.status.purple,
    theme.colors.status.indigo,
    theme.colors.status.info,
    theme.colors.status.amber,
    theme.colors.status.warning,
    theme.colors.status.error,
    theme.colors.status.pink,
    theme.colors.status.rose,
    theme.colors.status.brandBright,
    theme.colors.status.amber,
    theme.colors.status.brandPale,
    theme.colors.status.purple,
    theme.colors.status.purpleLight,
  ] as const;
};

export function getGroupColor(
  groupId: string | undefined,
  theme: Theme,
  allOptions?: { groupId?: string }[]
): string {
  if (!groupId) {
    return theme.colors.accent.primary;
  }

  const groupColors = getGroupColors(theme);

  if (allOptions) {
    const uniqueGroupIds = new Set<string>();

    for (const option of allOptions) {
      if (option.groupId) {
        uniqueGroupIds.add(option.groupId);
      }
    }

    const sortedGroupIds = Array.from(uniqueGroupIds).sort();

    const colorIndex = sortedGroupIds.indexOf(groupId);
    if (colorIndex !== -1) {
      return groupColors[colorIndex % groupColors.length];
    }
  }

  const hash = groupId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return groupColors[hash % groupColors.length];
}
