import { Check } from 'lucide-react-native';
import { Platform, Pressable, Text } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { choiceProps, type ChoiceRole } from '@/components/theme/choiceProps';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { usePressRipple } from '@/hooks/usePressRipple';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

type TabChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  role: Extract<ChoiceRole, 'radio' | 'button'>;
  testID: string;
  checkmark?: boolean;
  outlinedIdle?: boolean;
  idleOnCard?: boolean;
};

const TAB_PRESS_DELAY = Platform.OS === 'android' && { unstable_pressDelay: 130 };

export function TabChip(props: TabChipProps) {
  const theme = useTheme();

  if (isPlated(theme.skin)) {
    return <PlatedTabChip {...props} />;
  }

  return <FlatTabChip {...props} />;
}

function FlatTabChip({
  label,
  selected,
  onPress,
  role,
  testID,
  checkmark = false,
  idleOnCard = false,
}: TabChipProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const idle = idleOnCard ? 'bg-bg-card' : 'bg-bg-tint';
  const surface = selected ? 'border-transparent bg-accent-primary' : `border-border-light ${idle}`;

  return (
    <Pressable
      {...ripple}
      {...choiceProps(role, selected, onPress)}
      testID={testID}
      hitSlop={4}
      {...TAB_PRESS_DELAY}
      className={`min-h-9 min-w-9 flex-row items-center justify-center gap-1.5 overflow-hidden rounded-control border px-4 active:opacity-70 ${surface}`}
    >
      <Text
        className={`text-sm font-medium ${selected ? 'text-text-on-accent' : 'text-text-secondary'}`}
      >
        {label}
      </Text>
      {checkmark && selected ? (
        <Check size={theme.iconSize.sm} color={theme.colors.text.onAccent} />
      ) : null}
    </Pressable>
  );
}

function PlatedTabChip({
  label,
  selected,
  onPress,
  role,
  testID,
  checkmark = false,
  outlinedIdle = false,
}: TabChipProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const press = usePressTravel();
  const plateOffset = theme.skin.plateOffset.sm;
  const tone: ToneName = selected ? 'primary' : 'dark';
  const ink = skin.tones[tone].ink;

  if (!selected && !outlinedIdle) {
    return (
      <Pressable
        {...choiceProps(role, selected, onPress)}
        {...TAB_PRESS_DELAY}
        testID={testID}
        hitSlop={4}
        className="min-h-9 flex-row items-center px-4"
        style={{
          paddingRight: plateOffset + theme.spacing.padding.base,
          paddingBottom: plateOffset,
        }}
      >
        <Text className="text-sm font-medium text-text-secondary">{label}</Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      {...choiceProps(role, selected, onPress)}
      {...TAB_PRESS_DELAY}
      onPressIn={selected ? press.onPressIn : undefined}
      onPressOut={selected ? press.onPressOut : undefined}
      testID={testID}
      hitSlop={4}
      className="min-h-9 min-w-9 flex-row items-center justify-center"
      style={selected ? undefined : { paddingRight: plateOffset, paddingBottom: plateOffset }}
    >
      <SkinSurface
        tone={tone}
        plate={selected ? 'sm' : 'none'}
        tier="rect"
        radius={theme.borderRadius.control}
        press={selected ? press.progress : undefined}
        testID={`${testID}-surface`}
        faceClassName="min-h-9 flex-row items-center justify-center gap-1.5 px-4"
      >
        <Text className="text-sm font-medium" style={{ color: ink }}>
          {label}
        </Text>
        {checkmark && selected ? <Check size={theme.iconSize.sm} color={ink} /> : null}
      </SkinSurface>
    </Pressable>
  );
}
