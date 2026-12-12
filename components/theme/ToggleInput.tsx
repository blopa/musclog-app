import { Fragment, ReactNode, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';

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

const SWITCH_WIDTH = 52;
const DEFAULT_ICON_WIDTH = 40;
const MIN_TEXT_SIZE = 12;
const PILL_HEIGHT = 32;
const PILL_THUMB = 24;
const PILL_INSET = 3;

function ToggleSwitch({ item }: { item: ToggleItem }) {
  const theme = useTheme();
  if (!isPlated(theme.skin)) {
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

  const tones = theme.skin.tones;
  const dark = tones?.dark;
  const primary = tones?.primary;
  const paper = tones?.paper;
  const trackFill = item.value
    ? (primary?.fill ?? theme.colors.accent.primary)
    : (dark?.fill ?? theme.colors.background.card);
  const thumbLeft = item.value ? SWITCH_WIDTH - PILL_THUMB - PILL_INSET : PILL_INSET;

  return (
    <View
      accessibilityRole="switch"
      accessibilityLabel={item.label}
      accessibilityState={{ checked: item.value, disabled: item.disabled }}
      pointerEvents="none"
      style={{
        width: SWITCH_WIDTH,
        height: PILL_HEIGHT,
        borderRadius: PILL_HEIGHT / 2,
        borderWidth: theme.skin.outline.regular,
        borderColor: dark?.outline ?? theme.skin.outlineColor,
        backgroundColor: trackFill,
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: thumbLeft,
          width: PILL_THUMB,
          height: PILL_THUMB,
          borderRadius: PILL_THUMB / 2,
          borderWidth: theme.skin.outline.regular,
          borderColor: theme.skin.outlineColor,
          backgroundColor: paper?.fill ?? theme.colors.background.alwaysWhite,
        }}
      />
    </View>
  );
}

function ToggleRow({ item }: { item: ToggleItem }) {
  const theme = useTheme();
  const cramped = useIsCramped();
  const { width: rowWidth, fontScale, onLayout: onRowLayout } = useMeasuredWidth();
  const [iconWidth, setIconWidth] = useState(DEFAULT_ICON_WIDTH);
  const gap = theme.spacing.gap.sm;
  const rowPadding = theme.spacing.padding.md;

  const { showIcon, stackSwitch, fontSize } = layoutToggleRow(
    item.subtitle ? [item.label, item.subtitle] : [item.label],
    insetWidth(rowWidth, rowPadding),
    {
      fontSize: theme.typography.fontSize.sm,
      minSize: MIN_TEXT_SIZE,
      iconRoom: item.icon ? iconWidth + gap : 0,
      switchRoom: SWITCH_WIDTH + gap,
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
            padding: rowPadding,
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
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {item.label}
              </Text>
              {item.subtitle ? (
                <Text
                  style={{
                    fontSize,
                    color: theme.colors.text.secondary,
                    marginTop: theme.spacing.padding.xsHalf,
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
