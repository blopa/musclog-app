import { Check } from 'lucide-react-native';
import { Platform, Pressable, Text, View, type ViewStyle } from 'react-native';

import { ChipScroller } from '@/components/ChipScroller';
import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { type ChoiceProps, choiceProps, type ChoiceRole } from '@/components/theme/choiceProps';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type ChipRowOption<Id extends string> = {
  id: Id;
  label: string;
};

type ScrollableChipRowProps<Id extends string> = {
  tabs: ChipRowOption<Id>[];
  activeTab: Id;
  onTabChange: (tabId: Id) => void;
  containerClassName?: string;
  scrollViewContentContainerStyle?: ViewStyle;
  showContainer?: boolean;
  withCheckmark?: boolean;
  inactiveTextColor?: string;
  inactiveBackgroundColor?: string;
  platedInactiveOutline?: boolean;
  role?: Extract<ChoiceRole, 'radio'>;
};

export function ScrollableChipRow<Id extends string = string>({
  tabs,
  activeTab,
  onTabChange,
  containerClassName,
  scrollViewContentContainerStyle,
  showContainer = true,
  withCheckmark = false,
  inactiveTextColor,
  inactiveBackgroundColor,
  platedInactiveOutline = false,
  role,
}: ScrollableChipRowProps<Id>) {
  const theme = useTheme();

  const content = (
    <ChipScroller
      accessibilityRole={role ? 'radiogroup' : undefined}
      contentContainerStyle={
        scrollViewContentContainerStyle ?? { paddingHorizontal: theme.spacing.padding.xl }
      }
    >
      {tabs.map((tab) => {
        const selected = activeTab === tab.id;
        const select = () => onTabChange(tab.id);
        const choice: ChoiceProps = role
          ? choiceProps(role, selected, select)
          : { onPress: select };

        if (isPlated(theme.skin)) {
          return (
            <PlatedChipRowOption
              key={tab.id}
              label={tab.label}
              selected={selected}
              withCheckmark={withCheckmark}
              inactiveTextColor={inactiveTextColor}
              inactiveOutline={platedInactiveOutline}
              choice={choice}
            />
          );
        }

        return (
          <FlatChipRowOption
            key={tab.id}
            label={tab.label}
            selected={selected}
            withCheckmark={withCheckmark}
            inactiveTextColor={inactiveTextColor}
            inactiveBackgroundColor={inactiveBackgroundColor}
            choice={choice}
          />
        );
      })}
    </ChipScroller>
  );

  if (!showContainer) {
    return content;
  }

  return <View className={containerClassName || 'mb-4'}>{content}</View>;
}

type FlatChipRowOptionProps = {
  label: string;
  selected: boolean;
  withCheckmark: boolean;
  inactiveTextColor?: string;
  inactiveBackgroundColor?: string;
  choice: ChoiceProps;
};

function FlatChipRowOption({
  label,
  selected,
  withCheckmark,
  inactiveTextColor,
  inactiveBackgroundColor,
  choice,
}: FlatChipRowOptionProps) {
  const theme = useTheme();

  return (
    <Pressable
      hitSlop={4}
      className={`min-h-9 flex-row items-center rounded-control border px-4 ${
        selected ? 'border-transparent bg-accent-primary' : 'border-border-light bg-bg-tint'
      }`}
      style={
        selected || !inactiveBackgroundColor
          ? undefined
          : { backgroundColor: inactiveBackgroundColor }
      }
      {...choice}
      {...(Platform.OS === 'android' && { unstable_pressDelay: 130 })}
    >
      <Text
        className="text-sm font-medium"
        style={{
          color: selected
            ? theme.colors.text.onAccent
            : (inactiveTextColor ?? theme.colors.text.secondary),
        }}
      >
        {label}
      </Text>
      {selected && withCheckmark ? (
        <Check
          size={theme.iconSize.sm}
          color={theme.colors.text.onAccent}
          style={{ marginLeft: theme.spacing.margin['1half'] }}
        />
      ) : null}
    </Pressable>
  );
}

type PlatedChipRowOptionProps = {
  label: string;
  selected: boolean;
  withCheckmark: boolean;
  inactiveTextColor?: string;
  inactiveOutline: boolean;
  choice: ChoiceProps;
};

function PlatedChipRowOption({
  label,
  selected,
  withCheckmark,
  inactiveTextColor,
  inactiveOutline,
  choice,
}: PlatedChipRowOptionProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const press = usePressTravel();
  const plateOffset = theme.skin.plateOffset.sm;
  const ink = skin.tones.primary.ink;

  if (!selected) {
    if (inactiveOutline) {
      return (
        <Pressable
          hitSlop={4}
          style={{ paddingRight: plateOffset, paddingBottom: plateOffset }}
          {...choice}
          {...(Platform.OS === 'android' && { unstable_pressDelay: 130 })}
        >
          <SkinSurface
            tone="dark"
            plate="none"
            tier="rect"
            radius={theme.borderRadius.control}
            testID={`chip-row-${label}-surface`}
            faceClassName="min-h-9 flex-row items-center px-4"
          >
            <Text
              className="text-sm font-medium"
              style={{ color: inactiveTextColor ?? skin.tones.dark.ink }}
            >
              {label}
            </Text>
          </SkinSurface>
        </Pressable>
      );
    }

    return (
      <Pressable
        hitSlop={4}
        className="min-h-9 flex-row items-center px-4"
        style={{ paddingRight: plateOffset + 16, paddingBottom: plateOffset }}
        {...choice}
        {...(Platform.OS === 'android' && { unstable_pressDelay: 130 })}
      >
        <Text
          className="text-sm font-medium"
          style={{ color: inactiveTextColor ?? theme.colors.text.secondary }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      hitSlop={4}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      {...choice}
      {...(Platform.OS === 'android' && { unstable_pressDelay: 130 })}
    >
      <SkinSurface
        tone="primary"
        plate="sm"
        tier="rect"
        radius={theme.borderRadius.control}
        press={press.progress}
        testID={`chip-row-${label}-surface`}
        faceClassName="min-h-9 flex-row items-center px-4"
      >
        <Text className="text-sm font-medium" style={{ color: ink }}>
          {label}
        </Text>
        {withCheckmark ? (
          <Check
            size={theme.iconSize.sm}
            color={ink}
            style={{ marginLeft: theme.spacing.margin['1half'] }}
          />
        ) : null}
      </SkinSurface>
    </Pressable>
  );
}
