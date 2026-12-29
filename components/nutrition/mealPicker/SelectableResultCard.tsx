import { Check } from 'lucide-react-native';
import { PlatedOptionIndicator } from 'platework/src/skin/PlatedOptionRow';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import type { ReactNode } from 'react';
import { type AccessibilityRole, Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type SelectableResultCardProps = {
  isSelected: boolean;
  onToggle: () => void;
  testID?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel: string;
  children: ReactNode;
  expanded: ReactNode;
};

function FlatCheckIndicator({ selected }: { selected: boolean }) {
  const theme = useTheme();

  return (
    <View
      style={{
        width: theme.size.xl,
        height: theme.size.xl,
        borderRadius: theme.borderRadius.md,
        backgroundColor: selected ? theme.colors.accent.primary : 'transparent',
        borderWidth: selected ? 0 : theme.borderWidth.medium,
        borderColor: theme.colors.text.tertiary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {selected ? (
        <Check
          size={theme.iconSize.sm}
          color={theme.colors.text.onAccent}
          strokeWidth={theme.strokeWidth.thick}
        />
      ) : null}
    </View>
  );
}

export function SelectableResultCard({
  isSelected,
  onToggle,
  testID,
  accessibilityRole,
  accessibilityLabel,
  children,
  expanded,
}: SelectableResultCardProps) {
  const theme = useTheme();
  const plated = isPlated(theme.skin);
  const body = (
    <>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole={accessibilityRole}
        accessibilityState={accessibilityRole === 'checkbox' ? { checked: isSelected } : undefined}
        onPress={onToggle}
        style={{ flexDirection: 'row', gap: theme.spacing.gap.md }}
        testID={testID}
      >
        <View style={{ paddingTop: theme.spacing.padding.xs }}>
          {plated ? (
            <PlatedOptionIndicator selected={isSelected} round={false} />
          ) : (
            <FlatCheckIndicator selected={isSelected} />
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
      </Pressable>
      {isSelected ? (
        <View
          style={{
            marginTop: theme.spacing.padding.md,
            paddingTop: theme.spacing.padding.md,
            borderTopWidth: theme.borderWidth.thin,
            borderStyle: 'dashed',
            borderColor: theme.colors.border.light,
          }}
        >
          {expanded}
        </View>
      ) : null}
    </>
  );

  if (plated) {
    return (
      <SkinSurface
        tone="dark"
        plate="sm"
        plateTone={isSelected ? 'primary' : 'lilac'}
        outline="regular"
        tier="rect"
        radius={theme.borderRadius.card}
        faceStyle={{ padding: theme.spacing.padding.md }}
      >
        {body}
      </SkinSurface>
    );
  }

  return (
    <SkinBox
      style={{
        backgroundColor: theme.colors.background.cardElevated,
        borderRadius: theme.borderRadius.md,
        padding: theme.spacing.padding.md,
        borderWidth: theme.borderWidth.thin,
        borderColor: isSelected ? theme.colors.accent.primary : theme.colors.border.light,
      }}
    >
      {body}
    </SkinBox>
  );
}
