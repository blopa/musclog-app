import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { type AccessibilityRole, Pressable, View } from 'react-native';

import { PlatedOptionIndicator } from '@/components/skin/PlatedOptionRow';
import { SkinBox } from '@/components/skin/SkinBox';
import { SkinSurface } from '@/components/skin/SkinSurface';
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

  if (isPlated(theme.skin)) {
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
        <Pressable
          accessibilityLabel={accessibilityLabel}
          accessibilityRole={accessibilityRole}
          accessibilityState={
            accessibilityRole === 'checkbox' ? { checked: isSelected } : undefined
          }
          onPress={onToggle}
          style={{ flexDirection: 'row', gap: theme.spacing.gap.md }}
          testID={testID}
        >
          <View style={{ paddingTop: theme.spacing.padding.xs }}>
            <PlatedOptionIndicator selected={isSelected} round={false} />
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
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole={accessibilityRole}
        accessibilityState={accessibilityRole === 'checkbox' ? { checked: isSelected } : undefined}
        onPress={onToggle}
        style={{ flexDirection: 'row', gap: theme.spacing.gap.md }}
        testID={testID}
      >
        <View style={{ paddingTop: theme.spacing.padding.xs }}>
          <View
            style={{
              width: theme.size.xl,
              height: theme.size.xl,
              borderRadius: theme.borderRadius.md,
              backgroundColor: isSelected ? theme.colors.accent.primary : 'transparent',
              borderWidth: isSelected ? 0 : theme.borderWidth.medium,
              borderColor: theme.colors.text.tertiary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isSelected ? (
              <Check
                size={theme.iconSize.sm}
                color={theme.colors.text.onAccent}
                strokeWidth={theme.strokeWidth.thick}
              />
            ) : null}
          </View>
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
    </SkinBox>
  );
}
