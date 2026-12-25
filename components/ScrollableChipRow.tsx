import { View } from 'react-native';

import { ChipScroller } from '@/components/ChipScroller';
import { Chip } from '@/components/theme/Chip';
import { useTheme } from '@/hooks/useTheme';

type ChipRowOption<Id extends string> = {
  id: Id;
  label: string;
};

type ScrollableChipRowProps<Id extends string> = {
  tabs: ChipRowOption<Id>[];
  activeTab: Id;
  onTabChange: (tabId: Id) => void;
  containerClassName?: string;
  showContainer?: boolean;
  inset?: 'base' | 'xl';
  verticalPadding?: number;
  withCheckmark?: boolean;
  platedInactiveOutline?: boolean;
  inactiveOnCard?: boolean;
  role?: 'radio';
};

export function ScrollableChipRow<Id extends string = string>({
  tabs,
  activeTab,
  onTabChange,
  containerClassName,
  showContainer = true,
  inset,
  verticalPadding,
  withCheckmark,
  platedInactiveOutline,
  inactiveOnCard,
  role,
}: ScrollableChipRowProps<Id>) {
  const theme = useTheme();

  const content = (
    <ChipScroller
      accessibilityRole={role ? 'radiogroup' : undefined}
      verticalPadding={verticalPadding}
      contentContainerStyle={
        inset ? { paddingHorizontal: theme.spacing.padding[inset] } : undefined
      }
    >
      {tabs.map((tab) => (
        <Chip
          key={tab.id}
          variant="tab"
          role={role ?? 'button'}
          label={tab.label}
          selected={activeTab === tab.id}
          onPress={() => onTabChange(tab.id)}
          checkmark={withCheckmark}
          outlinedIdle={platedInactiveOutline}
          idleOnCard={inactiveOnCard}
          testID={`chip-row-${tab.label}`}
        />
      ))}
    </ChipScroller>
  );

  if (!showContainer) {
    return content;
  }

  return <View className={containerClassName || 'mb-4'}>{content}</View>;
}
