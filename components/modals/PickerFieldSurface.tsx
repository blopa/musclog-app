import { Edit, SquarePen } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { Sticker } from '@/components/skin/Sticker';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type PickerFieldSurfaceProps = {
  onPress: () => void;
  disabled: boolean;
  embedded: boolean;
  isCompact: boolean;
  clear?: { label: string; accessibilityLabel: string; onPress: () => void };
  children: ReactNode;
};

const PADDING = {
  embedded: { all: '', start: '', end: '' },
  compact: { all: 'p-3', start: 'py-3 pl-3', end: 'py-3 pr-3' },
  regular: { all: 'p-4', start: 'py-4 pl-4', end: 'py-4 pr-4' },
};

function paddingFor(embedded: boolean, isCompact: boolean) {
  if (embedded) {
    return PADDING.embedded;
  }

  return isCompact ? PADDING.compact : PADDING.regular;
}

export function PickerFieldSurface({
  onPress,
  disabled,
  embedded,
  isCompact,
  clear,
  children,
}: PickerFieldSurfaceProps) {
  const theme = useTheme();
  const Surface = embedded ? View : SkinBox;
  const padding = paddingFor(embedded, isCompact);
  const surfaceClasses = embedded
    ? 'min-w-0 overflow-hidden rounded-control bg-transparent'
    : 'rounded-control border border-ink/10 bg-bg-card';
  const editIcon = clear ? null : (
    <View className="shrink-0 justify-center pl-2">
      {isPlated(theme.skin) ? (
        <Sticker tone="yellow" size={24} tilt={3}>
          {(ink) => <Edit size={theme.iconSize.xs} color={ink} />}
        </Sticker>
      ) : (
        <Edit
          size={isCompact ? theme.iconSize.xs : theme.iconSize.sm}
          color={theme.colors.text.secondary}
        />
      )}
    </View>
  );

  return (
    <Surface className={`${surfaceClasses} flex-row items-center`}>
      <Pressable
        accessibilityRole="button"
        className={`min-w-0 flex-1 flex-row items-center ${clear ? padding.start : padding.all}`}
        onPress={onPress}
        disabled={disabled}
      >
        {children}
        {editIcon}
      </Pressable>
      {clear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clear.accessibilityLabel}
          className={`shrink-0 flex-row items-center gap-1 self-stretch pl-2 ${padding.end}`}
          onPress={clear.onPress}
          disabled={disabled}
          hitSlop={8}
        >
          <SquarePen size={theme.iconSize.xs} color={theme.colors.accent.primary} />
          <Text className="text-sm font-medium text-accent-primary">{clear.label}</Text>
        </Pressable>
      ) : null}
    </Surface>
  );
}
