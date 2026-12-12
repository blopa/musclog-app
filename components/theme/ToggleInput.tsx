import { Check } from 'lucide-react-native';
import { Fragment, ReactNode, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { PlatedList } from '@/components/skin/PlatedList';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useMeasuredWidth } from '@/hooks/useMeasuredWidth';
import { useTheme } from '@/hooks/useTheme';
import { insetWidth, layoutToggleRow } from '@/utils/fitText';
import { isPlated } from '@/utils/skin';

type ToggleItem = {
  key: string;
  label: string;
  subtitle?: string;
  icon?: ReactNode;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
};

type TogglableSettingsProps = {
  items: ToggleItem[];
  header?: ReactNode;
};

const FLAT_SWITCH_WIDTH = 52;
const DEFAULT_ICON_WIDTH = 40;
const MIN_TEXT_SIZE = 12;
const TRACK_WIDTH = 58;
const TRACK_HEIGHT = 32;
const THUMB_SIZE = 22;
const THUMB_INSET = 3;
const THUMB_TRAVEL_MS = 90;

function PlatedSwitch({ item }: { item: ToggleItem }) {
  const theme = useTheme();
  const { skin, colors } = theme;
  const outline = skin.outline.strong;
  const inner = TRACK_WIDTH - outline * 2;
  const travel = inner - THUMB_SIZE - THUMB_INSET * 2;
  const plate = skin.plateOffset.sm;
  const tones = skin.tones;
  const on = item.value;
  const trackOutline = on ? tones?.primary.outline : tones?.dark.outline;
  const thumbFill = on ? tones?.yellow.fill : tones?.dark.inkSoft;
  const thumbOutline = on ? tones?.yellow.outline : tones?.dark.outline;
  const thumbStyle = useAnimatedStyle(
    () => ({
      transform: [
        { translateX: withTiming(item.value ? travel : 0, { duration: THUMB_TRAVEL_MS }) },
      ],
    }),
    [item.value, travel]
  );

  return (
    <View
      accessibilityRole="switch"
      accessibilityLabel={item.label}
      accessibilityState={{ checked: item.value, disabled: item.disabled }}
      aria-checked={item.value}
      aria-disabled={item.disabled}
      pointerEvents="none"
      style={{ width: TRACK_WIDTH + plate, height: TRACK_HEIGHT + plate }}
    >
      <View
        style={{
          position: 'absolute',
          left: plate,
          top: plate,
          width: TRACK_WIDTH,
          height: TRACK_HEIGHT,
          borderRadius: theme.borderRadius.inner,
          backgroundColor: tones?.dark.plate ?? colors.accent.primary,
        }}
      />
      <View
        style={{
          width: TRACK_WIDTH,
          height: TRACK_HEIGHT,
          borderRadius: theme.borderRadius.inner,
          borderWidth: outline,
          borderColor: trackOutline ?? skin.outlineColor,
          backgroundColor: on
            ? (tones?.primary.fill ?? colors.accent.primary)
            : colors.background.primary,
          justifyContent: 'center',
        }}
      >
        <Animated.View
          style={[
            {
              marginLeft: THUMB_INSET,
              width: THUMB_SIZE,
              height: THUMB_SIZE,
              borderRadius: theme.borderRadius.tag,
              borderWidth: skin.outline.regular,
              borderColor: thumbOutline ?? skin.outlineColor,
              backgroundColor: thumbFill ?? colors.background.alwaysWhite,
              alignItems: 'center',
              justifyContent: 'center',
            },
            thumbStyle,
          ]}
        >
          {on ? (
            <Check size={14} color={tones?.yellow.ink ?? skin.outlineColor} strokeWidth={4} />
          ) : null}
        </Animated.View>
      </View>
    </View>
  );
}

function ToggleSwitch({ item }: { item: ToggleItem }) {
  const theme = useTheme();
  if (isPlated(theme.skin)) {
    return <PlatedSwitch item={item} />;
  }

  return (
    <Switch
      accessibilityLabel={item.label}
      disabled={item.disabled}
      value={item.value}
      onValueChange={item.onValueChange}
      trackColor={{
        false: theme.colors.background.hairline,
        true: theme.colors.accent.primary,
      }}
      thumbColor={theme.colors.background.alwaysWhite}
    />
  );
}

function ToggleRow({ item }: { item: ToggleItem }) {
  const theme = useTheme();
  const cramped = useIsCramped();
  const { width: rowWidth, fontScale, onLayout: onRowLayout } = useMeasuredWidth();
  const [iconWidth, setIconWidth] = useState(DEFAULT_ICON_WIDTH);
  const plated = isPlated(theme.skin);
  const switchWidth = plated ? TRACK_WIDTH + theme.skin.plateOffset.sm : FLAT_SWITCH_WIDTH;
  const gap = plated ? theme.spacing.gap.base : theme.spacing.gap.sm;
  const rowPadding = plated ? theme.spacing.padding.lg : theme.spacing.padding.md;

  const { showIcon, stackSwitch, fontSize } = layoutToggleRow(
    item.subtitle ? [item.label, item.subtitle] : [item.label],
    insetWidth(rowWidth, rowPadding),
    {
      fontSize: theme.typography.fontSize.sm,
      minSize: MIN_TEXT_SIZE,
      iconRoom: item.icon ? iconWidth + gap : 0,
      switchRoom: switchWidth + gap,
      dropIcon: cramped,
      fontScale,
    }
  );

  return (
    <Pressable
      disabled={item.disabled}
      onPress={() => !item.disabled && item.onValueChange(!item.value)}
    >
      {({ pressed }) => (
        <View
          onLayout={onRowLayout}
          style={{
            flexDirection: stackSwitch ? 'column' : 'row',
            alignItems: stackSwitch ? 'stretch' : 'center',
            justifyContent: 'space-between',
            gap,
            paddingHorizontal: rowPadding,
            paddingVertical: plated ? theme.spacing.padding.base : rowPadding,
            backgroundColor: pressed ? theme.colors.background.tint : undefined,
            opacity: item.disabled ? 0.4 : 1,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap,
              flexShrink: stackSwitch ? 0 : 1,
              flexGrow: stackSwitch ? 0 : 1,
              minWidth: 0,
            }}
          >
            {showIcon ? (
              <View onLayout={(event) => setIconWidth(event.nativeEvent.layout.width)}>
                {item.icon}
              </View>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{
                  fontSize,
                  color: theme.colors.text.primary,
                  fontWeight: plated
                    ? theme.typography.fontWeight.semibold
                    : theme.typography.fontWeight.medium,
                }}
              >
                {item.label}
              </Text>
              {item.subtitle ? (
                <Text
                  style={{
                    fontSize,
                    color: theme.colors.text.secondary,
                    marginTop: plated ? theme.spacing.padding.xs : theme.spacing.padding.xsHalf,
                  }}
                >
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
          </View>
          <View style={{ flexShrink: 0, alignSelf: stackSwitch ? 'flex-end' : undefined }}>
            <ToggleSwitch item={item} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function ToggleInput(props: TogglableSettingsProps) {
  const theme = useTheme();
  const items: ToggleItem[] = props.items;
  const hasHeader = !!props.header;

  if (isPlated(theme.skin)) {
    return (
      <PlatedList header={props.header} style={{ marginBottom: theme.spacing.padding.base }}>
        {items.map((it) => (
          <ToggleRow key={it.key} item={it} />
        ))}
      </PlatedList>
    );
  }

  return (
    <View
      style={{
        backgroundColor: theme.colors.background.card,
        borderRadius: theme.borderRadius.lg,
        marginBottom: theme.spacing.padding.base,
        padding: hasHeader ? 0 : theme.spacing.padding.sm,
        overflow: 'hidden',
        borderWidth: theme.borderWidth.thin,
        borderColor: theme.colors.border.light,
      }}
    >
      {props.header}
      {items.map((it, idx) => (
        <Fragment key={it.key}>
          <ToggleRow item={it} />
          {idx < items.length - 1 ? (
            <View
              style={{
                height: theme.borderWidth.thin,
                backgroundColor: theme.colors.border.light,
                marginHorizontal: theme.spacing.padding.sm,
              }}
            />
          ) : null}
        </Fragment>
      ))}
    </View>
  );
}
